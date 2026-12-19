import asyncio
import json
from urllib.parse import parse_qs

import httpx
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.main import app
from app.youtube_oauth import _database, _fernet


def configure(monkeypatch, tmp_path):
    monkeypatch.setenv("CINEAI_ACCESS_TOKEN", "admin-test-key")
    monkeypatch.setenv("YOUTUBE_CLIENT_ID", "test-client-id")
    monkeypatch.setenv("YOUTUBE_CLIENT_SECRET", "test-client-secret")
    monkeypatch.setenv("CINEAI_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("TOKEN_ENCRYPTION_KEY", Fernet.generate_key().decode())


def seed_refresh_token():
    encrypted = _fernet().encrypt(b"test-refresh-token")
    with _database() as db:
        db.execute(
            """INSERT INTO youtube_oauth_credentials(id, encrypted_refresh_token, connected_at, granted_scope)
               VALUES (1, ?, 1, 'https://www.googleapis.com/auth/youtube.upload')""",
            (encrypted,),
        )


def test_upload_requires_gateway_key(monkeypatch, tmp_path):
    configure(monkeypatch, tmp_path)
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/youtube/upload",
            files={"video": ("clip.mp4", b"video", "video/mp4")},
            data={"title": "test"},
        )
    assert response.status_code == 401


def test_upload_is_private_by_default_and_streams_to_google(monkeypatch, tmp_path):
    configure(monkeypatch, tmp_path)
    seed_refresh_token()
    seen = {"media": b""}

    async def google_handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "oauth2.googleapis.com":
            form = parse_qs((await request.aread()).decode())
            assert form["refresh_token"] == ["test-refresh-token"]
            assert form["grant_type"] == ["refresh_token"]
            return httpx.Response(200, json={"access_token": "short-lived-access-token"})
        if request.method == "POST" and request.url.host == "www.googleapis.com":
            metadata = json.loads((await request.aread()).decode())
            assert metadata["status"]["privacyStatus"] == "private"
            assert request.headers["x-upload-content-length"] == "10"
            return httpx.Response(
                200,
                headers={"Location": "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&upload_id=test"},
            )
        if request.method == "PUT" and request.url.host == "www.googleapis.com":
            seen["media"] = await request.aread()
            return httpx.Response(201, json={"id": "video-abc", "status": {"privacyStatus": "private"}})
        return httpx.Response(404)

    with TestClient(app) as client:
        async def install_transport():
            await app.state.client.aclose()
            app.state.client = httpx.AsyncClient(transport=httpx.MockTransport(google_handler))

        asyncio.run(install_transport())
        response = client.post(
            "/api/v1/youtube/upload",
            headers={"X-CineAI-Key": "admin-test-key"},
            files={"video": ("clip.mp4", b"0123456789", "video/mp4")},
            data={"title": "Private test"},
        )

    assert response.status_code == 200
    assert response.json() == {
        "uploaded": True,
        "video_id": "video-abc",
        "watch_url": "https://youtu.be/video-abc",
        "privacy_status": "private",
    }
    assert seen["media"] == b"0123456789"


def test_upload_rejects_invalid_privacy_status(monkeypatch, tmp_path):
    configure(monkeypatch, tmp_path)
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/youtube/upload",
            headers={"X-CineAI-Key": "admin-test-key"},
            files={"video": ("clip.mp4", b"video", "video/mp4")},
            data={"title": "test", "privacy_status": "friends"},
        )
    assert response.status_code == 422
