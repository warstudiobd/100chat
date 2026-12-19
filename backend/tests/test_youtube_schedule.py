import asyncio
import json
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import parse_qs

import httpx
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.main import app
from app.youtube_oauth import _database, _fernet
from app.youtube_schedule import _ensure_jobs_table, process_due_upload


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


def test_queue_list_and_cancel_scheduled_upload(monkeypatch, tmp_path):
    configure(monkeypatch, tmp_path)
    seed_refresh_token()
    schedule_time = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
    with TestClient(app) as client:
        queued = client.post(
            "/api/v1/youtube/schedules",
            headers={"X-CineAI-Key": "admin-test-key"},
            files={"video": ("clip.mp4", b"video-data", "video/mp4")},
            data={"title": "Scheduled test", "scheduled_for": schedule_time},
        )
        assert queued.status_code == 200
        assert queued.json()["status"] == "queued"
        assert queued.json()["privacy_status"] == "private"
        assert Path(tmp_path, "scheduled-videos", f"{queued.json()['id']}.video").is_file()

        listing = client.get("/api/v1/youtube/schedules", headers={"X-CineAI-Key": "admin-test-key"})
        assert listing.status_code == 200
        assert len(listing.json()["items"]) == 1

        cancelled = client.delete(
            f"/api/v1/youtube/schedules/{queued.json()['id']}",
            headers={"X-CineAI-Key": "admin-test-key"},
        )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert not Path(tmp_path, "scheduled-videos", f"{queued.json()['id']}.video").exists()


def test_schedule_requires_timezone(monkeypatch, tmp_path):
    configure(monkeypatch, tmp_path)
    seed_refresh_token()
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/youtube/schedules",
            headers={"X-CineAI-Key": "admin-test-key"},
            files={"video": ("clip.mp4", b"video", "video/mp4")},
            data={"title": "Scheduled test", "scheduled_for": "2030-01-01T09:00:00"},
        )
    assert response.status_code == 422
    assert "timezone offset" in response.json()["detail"]


def test_worker_uploads_due_job_and_marks_it_complete(monkeypatch, tmp_path):
    configure(monkeypatch, tmp_path)
    seed_refresh_token()
    _ensure_jobs_table()
    job_id = uuid.uuid4().hex
    video_path = Path(tmp_path, "scheduled-videos", f"{job_id}.video")
    video_path.parent.mkdir(parents=True, exist_ok=True)
    video_path.write_bytes(b"scheduled-video")
    now = int(time.time())
    with _database() as db:
        db.execute(
            """INSERT INTO youtube_scheduled_uploads
               (id, title, description, privacy_status, scheduled_for, video_path, video_size,
                content_type, status, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)""",
            (job_id, "Scheduled private test", "", "private", now - 1, str(video_path), 15, "video/mp4", now - 2, now - 2),
        )

    async def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "oauth2.googleapis.com":
            form = parse_qs((await request.aread()).decode())
            assert form["refresh_token"] == ["test-refresh-token"]
            return httpx.Response(200, json={"access_token": "short-lived-access-token"})
        if request.method == "POST" and request.url.host == "www.googleapis.com":
            metadata = json.loads((await request.aread()).decode())
            assert metadata["status"]["privacyStatus"] == "private"
            return httpx.Response(
                200,
                headers={"Location": "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&upload_id=scheduled-test"},
            )
        if request.method == "PUT" and request.url.host == "www.googleapis.com":
            assert await request.aread() == b"scheduled-video"
            return httpx.Response(201, json={"id": "scheduled-video-id"})
        return httpx.Response(404)

    async def run_worker_once():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            fake_app = SimpleNamespace(state=SimpleNamespace(client=client))
            return await process_due_upload(fake_app)

    assert asyncio.run(run_worker_once()) is True
    with _database() as db:
        row = db.execute("SELECT status, youtube_video_id, last_error FROM youtube_scheduled_uploads WHERE id=?", (job_id,)).fetchone()
    assert row["status"] == "uploaded"
    assert row["youtube_video_id"] == "scheduled-video-id"
    assert row["last_error"] is None
    assert not video_path.exists()
