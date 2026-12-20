from __future__ import annotations

import time
from pathlib import Path

from fastapi.testclient import TestClient

import colab_comfy_worker as worker


def test_health_is_liveness_only():
    with TestClient(worker.app) as client:
        response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json() == {"ok": True, "service": "cineai-colab-comfy-worker"}


def test_generation_requires_worker_token(monkeypatch):
    monkeypatch.setenv("VIDEO_WORKER_TOKEN", "worker-secret")
    with TestClient(worker.app) as client:
        response = client.post(
            "/generate",
            json={"workflow": "text_to_video", "model": "LTX-Video", "prompt": "A moving scene"},
        )
    assert response.status_code == 401


def test_build_graph_maps_studio_video_request():
    request = worker.VideoRequest(
        workflow="text_to_video",
        model="LTX-Video",
        prompt="A candle flickers in a dark room",
        aspect_ratio="16:9",
        duration_seconds=8,
        atmosphere={"lighting_mood": "Foggy Cold", "camera_style": "Slow Zoom"},
        genre="Psychological Thriller",
    )

    graph = worker.build_comfy_prompt(request, seed=123)

    assert graph["21"]["inputs"] == {
        "width": 512,
        "height": 320,
        "length": 25,
        "batch_size": 1,
    }
    assert graph["45"]["inputs"]["unet_name"] == worker.MODEL_FILE
    assert graph["34"]["inputs"]["clip_name"] == worker.TEXT_ENCODER_FILE
    assert graph["6"]["inputs"]["text"].startswith("A candle flickers")
    assert "Foggy Cold" in graph["6"]["inputs"]["text"]
    assert graph["35"]["inputs"]["seed"] == 123


def test_rejects_unavailable_model():
    request = worker.VideoRequest(
        workflow="text_to_video",
        model="CogVideoX",
        prompt="A moving scene",
    )
    try:
        worker.build_comfy_prompt(request, seed=123)
    except Exception as exc:
        assert getattr(exc, "status_code", None) == 422
    else:
        raise AssertionError("Unsupported model should be rejected")


def test_signed_video_url_serves_only_matching_job(monkeypatch, tmp_path):
    monkeypatch.setenv("VIDEO_WORKER_TOKEN", "worker-secret")
    monkeypatch.setattr(worker, "OUTPUT_DIR", Path(tmp_path))
    job_id = "d4d62d90-49e9-49fc-a9e5-c9d8205da0a2"
    (tmp_path / f"{job_id}.mp4").write_bytes(b"fake-mp4-data")
    expires = int(time.time()) + 600
    message = f"{job_id}:{expires}".encode("utf-8")
    import hashlib
    import hmac

    signature = hmac.new(b"worker-secret", message, hashlib.sha256).hexdigest()

    with TestClient(worker.app) as client:
        valid = client.get(
            f"/files/{job_id}.mp4",
            params={"expires": expires, "signature": signature},
        )
        invalid = client.get(
            f"/files/{job_id}.mp4",
            params={"expires": expires, "signature": "invalid"},
        )
    assert valid.status_code == 200
    assert valid.headers["content-type"].startswith("video/mp4")
    assert valid.content == b"fake-mp4-data"
    assert invalid.status_code == 403
