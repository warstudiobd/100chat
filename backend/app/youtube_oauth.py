"""Single-owner YouTube OAuth authorization with encrypted, durable refresh-token storage."""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator
from urllib.parse import urlencode, urlsplit

import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse

router = APIRouter(prefix="/api/v1/oauth/youtube", tags=["YouTube OAuth"])
SCOPE = "https://www.googleapis.com/auth/youtube.upload"
AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
STATE_TTL_SECONDS = 600


def _config(name: str) -> str:
    return os.getenv(name, "").strip()


def _redirect_uri() -> str:
    base = _config("PUBLIC_BASE_URL").rstrip("/")
    if not base:
        raise HTTPException(status_code=503, detail="OAuth is not configured: PUBLIC_BASE_URL is missing")
    parsed = urlsplit(base)
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.path
        or parsed.query
        or parsed.fragment
    ):
        raise HTTPException(status_code=503, detail="PUBLIC_BASE_URL must be the permanent HTTPS backend origin")
    return f"{base}{router.prefix}/callback"


def _db_path() -> Path:
    return Path(_config("CINEAI_DATA_DIR") or "/data") / "cineai.sqlite3"


def _connect() -> sqlite3.Connection:
    path = _db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA journal_mode=WAL")
    db.execute("""
        CREATE TABLE IF NOT EXISTS youtube_oauth_state (
            state_hash TEXT PRIMARY KEY,
            created_at INTEGER NOT NULL
        )
    """)
    db.execute("""
        CREATE TABLE IF NOT EXISTS youtube_oauth_credentials (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            encrypted_refresh_token BLOB NOT NULL,
            connected_at INTEGER NOT NULL,
            granted_scope TEXT NOT NULL
        )
    """)
    return db


@contextmanager
def _database() -> Iterator[sqlite3.Connection]:
    db = _connect()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def _fernet() -> Fernet:
    key = _config("TOKEN_ENCRYPTION_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="OAuth is not configured: TOKEN_ENCRYPTION_KEY is missing")
    try:
        return Fernet(key.encode("ascii"))
    except (ValueError, UnicodeEncodeError) as exc:
        raise HTTPException(status_code=503, detail="TOKEN_ENCRYPTION_KEY must be a valid Fernet key") from exc


def _require_admin(request: Request) -> None:
    expected = _config("CINEAI_ACCESS_TOKEN")
    supplied = request.headers.get("x-cineai-key", "")
    if not expected or not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="Invalid CineAI gateway key")


def _page(title: str, message: str, status_code: int = 200) -> HTMLResponse:
    # Fixed strings only; never interpolate untrusted Google query parameters into HTML.
    return HTMLResponse(
        f"<!doctype html><html lang='en'><meta charset='utf-8'>"
        f"<meta name='viewport' content='width=device-width,initial-scale=1'>"
        f"<title>{title}</title><body style='font:16px system-ui;max-width:36rem;margin:12vh auto;padding:1rem'>"
        f"<h1>{title}</h1><p>{message}</p></body></html>",
        status_code=status_code,
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )


@router.post("/start")
async def start_authorization(request: Request):
    """Return a Google consent URL. Caller must keep the gateway key server-side."""
    _require_admin(request)
    client_id = _config("YOUTUBE_CLIENT_ID")
    if not client_id:
        raise HTTPException(status_code=503, detail="OAuth is not configured: YOUTUBE_CLIENT_ID is missing")
    redirect_uri = _redirect_uri()
    _fernet()  # fail early rather than obtaining consent that cannot be saved securely

    state = secrets.token_urlsafe(32)
    now = int(time.time())
    with _database() as db:
        db.execute("DELETE FROM youtube_oauth_state WHERE created_at < ?", (now - STATE_TTL_SECONDS,))
        db.execute(
            "INSERT INTO youtube_oauth_state(state_hash, created_at) VALUES (?, ?)",
            (hashlib.sha256(state.encode()).hexdigest(), now),
        )

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": SCOPE,
        "access_type": "offline",
        "include_granted_scopes": "true",
        "prompt": "consent",
        "state": state,
    }
    return {"authorization_url": f"{AUTH_ENDPOINT}?{urlencode(params)}", "expires_in": STATE_TTL_SECONDS}


@router.get("/callback")
async def authorization_callback(request: Request):
    state = request.query_params.get("state", "")
    if not state or len(state) > 256:
        return _page("YouTube connection failed", "The OAuth state is missing or invalid.", 400)

    state_hash = hashlib.sha256(state.encode()).hexdigest()
    now = int(time.time())
    with _database() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT created_at FROM youtube_oauth_state WHERE state_hash = ?", (state_hash,)).fetchone()
        if row is None or row["created_at"] < now - STATE_TTL_SECONDS:
            db.execute("DELETE FROM youtube_oauth_state WHERE state_hash = ?", (state_hash,))
            db.commit()
            return _page("YouTube connection failed", "This authorization request expired or was already used. Start again from CineAI.", 400)
        # Single-use state, including Google error responses.
        db.execute("DELETE FROM youtube_oauth_state WHERE state_hash = ?", (state_hash,))
        db.commit()

    if request.query_params.get("error"):
        return _page("YouTube connection not completed", "Google authorization was cancelled or denied. No account was connected.", 400)
    code = request.query_params.get("code", "")
    if not code or len(code) > 4096:
        return _page("YouTube connection failed", "Google did not return a valid authorization code.", 400)

    client_id = _config("YOUTUBE_CLIENT_ID")
    client_secret = _config("YOUTUBE_CLIENT_SECRET")
    if not client_id or not client_secret:
        return _page("YouTube connection unavailable", "Backend OAuth credentials are not configured. Contact the administrator.", 503)
    try:
        token_response = await request.app.state.client.post(
            TOKEN_ENDPOINT,
            data={
                "code": code,
                "client_id": client_id,
                "client_secret": client_secret,
                "redirect_uri": _redirect_uri(),
                "grant_type": "authorization_code",
            },
            headers={"Accept": "application/json"},
        )
        token_response.raise_for_status()
        token_data = token_response.json()
    except (httpx.HTTPError, ValueError):
        return _page("YouTube connection failed", "Google could not complete authorization. Start a new request and try again.", 502)

    refresh_token = token_data.get("refresh_token")
    granted_scopes = set(str(token_data.get("scope", "")).split())
    if not refresh_token or SCOPE not in granted_scopes:
        return _page(
            "YouTube connection incomplete",
            "Google did not grant offline upload access. Revoke this app in your Google Account, then start authorization again.",
            400,
        )

    encrypted = _fernet().encrypt(refresh_token.encode("utf-8"))
    with _database() as db:
        db.execute(
            """INSERT INTO youtube_oauth_credentials(id, encrypted_refresh_token, connected_at, granted_scope)
               VALUES (1, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET encrypted_refresh_token=excluded.encrypted_refresh_token,
                   connected_at=excluded.connected_at, granted_scope=excluded.granted_scope""",
            (encrypted, now, " ".join(sorted(granted_scopes))),
        )
    return _page("YouTube connected", "Authorization succeeded. CineAI saved the refresh token encrypted on the backend. You may close this page.")


@router.get("/status")
async def connection_status(request: Request):
    _require_admin(request)
    with _database() as db:
        row = db.execute("SELECT connected_at, granted_scope FROM youtube_oauth_credentials WHERE id = 1").fetchone()
    return {
        "connected": row is not None,
        "connected_at": row["connected_at"] if row else None,
        "scopes": row["granted_scope"].split() if row else [],
    }


@router.delete("/connection")
async def disconnect(request: Request):
    _require_admin(request)
    with _database() as db:
        db.execute("DELETE FROM youtube_oauth_credentials WHERE id = 1")
    return {"connected": False}


def get_youtube_refresh_token() -> str | None:
    """Internal backend helper; never expose this value from a public HTTP endpoint."""
    with _database() as db:
        row = db.execute("SELECT encrypted_refresh_token FROM youtube_oauth_credentials WHERE id = 1").fetchone()
    if row is None:
        return None
    try:
        return _fernet().decrypt(bytes(row["encrypted_refresh_token"])).decode("utf-8")
    except (InvalidToken, UnicodeDecodeError) as exc:
        raise RuntimeError("Stored YouTube credentials cannot be decrypted; verify TOKEN_ENCRYPTION_KEY") from exc
