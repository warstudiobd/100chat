import asyncio
import json

import httpx
from fastapi.testclient import TestClient

from app.main import app


def make_client(monkeypatch, target="https://worker.test/render"):
    monkeypatch.setenv("CINEAI_ACCESS_TOKEN", "test-secret")
    monkeypatch.setenv("VIDEO_WORKER_URL", target)
    return TestClient(app)


def test_rejects_missing_gateway_key(monkeypatch):
    with make_client(monkeypatch) as client:
        response = client.post("/api/v1/jobs/video", json={"workflow": "text_to_video"})
    assert response.status_code == 401


def test_fails_closed_when_worker_missing(monkeypatch):
    monkeypatch.setenv("CINEAI_ACCESS_TOKEN", "test-secret")
    monkeypatch.delenv("VIDEO_WORKER_URL", raising=False)
    with TestClient(app) as client:
        response = client.post("/api/v1/jobs/video", headers={"X-CineAI-Key": "test-secret"}, json={"workflow": "text_to_video"})
    assert response.status_code == 503
    assert "VIDEO_WORKER_URL" in response.json()["detail"]


def test_streams_real_worker_response(monkeypatch):
    monkeypatch.setenv("VIDEO_WORKER_TOKEN", "worker-secret")
    seen = {}

    async def handler(request: httpx.Request) -> httpx.Response:
        seen["method"] = request.method
        seen["content_type"] = request.headers.get("content-type")
        seen["authorization"] = request.headers.get("authorization")
        seen["request_id"] = request.headers.get("x-request-id")
        seen["body"] = await request.aread()
        return httpx.Response(202, json={"job_id": "worker-123", "status": "queued"})

    with make_client(monkeypatch) as client:
        async def install_transport():
            await app.state.client.aclose()
            app.state.client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
        asyncio.run(install_transport())
        response = client.post(
            "/api/v1/jobs/video",
            headers={"X-CineAI-Key": "test-secret", "Content-Type": "multipart/form-data; boundary=demo"},
            content=b"--demo\r\nContent-Disposition: form-data; name=\"payload\"\r\n\r\n{}\r\n--demo--\r\n",
        )
    assert response.status_code == 202
    assert response.json() == {"job_id": "worker-123", "status": "queued"}
    assert seen["method"] == "POST"
    assert seen["content_type"].startswith("multipart/form-data; boundary=demo")
    assert b'name="payload"' in seen["body"]
    assert seen["authorization"] == "Bearer worker-secret"
    assert seen["request_id"]
