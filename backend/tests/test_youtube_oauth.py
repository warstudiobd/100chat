import asyncio
from urllib.parse import parse_qs, urlparse

import httpx
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.main import app
from app.youtube_oauth import SCOPE, get_youtube_refresh_token


def configure(monkeypatch, tmp_path):
    monkeypatch.setenv("CINEAI_ACCESS_TOKEN", "admin-test-key")
    monkeypatch.setenv("YOUTUBE_CLIENT_ID", "client-id.apps.googleusercontent.com")
    monkeypatch.setenv("YOUTUBE_CLIENT_SECRET", "test-client-secret")
    monkeypatch.setenv("PUBLIC_BASE_URL", "https://api.cineai.example")
    monkeypatch.setenv("CINEAI_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("TOKEN_ENCRYPTION_KEY", Fernet.generate_key().decode())


def test_oauth_start_requires_admin_and_has_correct_redirect(monkeypatch, tmp_path):
    configure(monkeypatch, tmp_path)
    with TestClient(app) as client:
        assert client.post("/api/v1/oauth/youtube/start").status_code == 401
        response = client.post(
            "/api/v1/oauth/youtube/start", headers={"X-CineAI-Key": "admin-test-key"}
        )
    assert response.status_code == 200
    params = parse_qs(urlparse(response.json()["authorization_url"]).query)
    assert params["redirect_uri"] == [
        "https://api.cineai.example/api/v1/oauth/youtube/callback"
    ]
    assert params["scope"] == [SCOPE]
    assert params["access_type"] == ["offline"]
    assert params["state"]
    assert response.json()["expires_in"] == 600


def test_callback_saves_only_encrypted_refresh_token_and_state_is_single_use(
    monkeypatch, tmp_path
):
    configure(monkeypatch, tmp_path)
    calls = []

    async def google_token_handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        # Check the form payload without logging any credentials or authorization codes.
        form = parse_qs((await request.aread()).decode())
        assert form["grant_type"] == ["authorization_code"]
        assert form["redirect_uri"] == [
            "https://api.cineai.example/api/v1/oauth/youtube/callback"
        ]
        return httpx.Response(
            200,
            json={
                "access_token": "short-lived-access-token",
                "refresh_token": "private-refresh-token",
                "scope": SCOPE,
                "token_type": "Bearer",
                "expires_in": 3600,
            },
        )

    with TestClient(app) as client:
        async def install_transport():
            await app.state.client.aclose()
            app.state.client = httpx.AsyncClient(transport=httpx.MockTransport(google_token_handler))

        asyncio.run(install_transport())
        started = client.post(
            "/api/v1/oauth/youtube/start", headers={"X-CineAI-Key": "admin-test-key"}
        )
        state = parse_qs(urlparse(started.json()["authorization_url"]).query)["state"][0]
        callback = client.get(
            "/api/v1/oauth/youtube/callback",
            params={"state": state, "code": "single-use-code"},
        )
        assert callback.status_code == 200
        assert "YouTube connected" in callback.text
        assert client.get(
            "/api/v1/oauth/youtube/status", headers={"X-CineAI-Key": "admin-test-key"}
        ).json()["connected"] is True
        replay = client.get(
            "/api/v1/oauth/youtube/callback",
            params={"state": state, "code": "replayed-code"},
        )

    assert replay.status_code == 400
    assert len(calls) == 1
    assert get_youtube_refresh_token() == "private-refresh-token"


def test_callback_without_known_state_does_not_exchange_code(monkeypatch, tmp_path):
    configure(monkeypatch, tmp_path)
    with TestClient(app) as client:
        response = client.get(
            "/api/v1/oauth/youtube/callback",
            params={"state": "not-issued-by-this-backend", "code": "test-code"},
        )
    assert response.status_code == 400
    assert "expired or was already used" in response.text
