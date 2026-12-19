"""Authenticated streaming gateway for real CineAI worker services.

The gateway deliberately does not fabricate jobs: an absent worker is a 503,
and worker status/results are passed back to the client.
"""
from __future__ import annotations

import asyncio
import hmac
import os
from contextlib import asynccontextmanager
from uuid import uuid4

import httpx
from fastapi import FastAPI, HTTPException, Request

from app.youtube_oauth import router as youtube_oauth_router
from app.youtube_schedule import router as youtube_schedule_router, schedule_worker
from app.youtube_upload import router as youtube_upload_router
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

SERVICE_ENV = {
    "orchestrator": "OPENMONTAGE_URL",
    "video": "VIDEO_WORKER_URL",
    "swap": "SWAP_WORKER_URL",
    "dub": "DUB_WORKER_URL",
    "ffmpeg": "FFMPEG_WORKER_URL",
    "social": "SOCIAL_WORKER_URL",
}
ALLOWED_CONTENT_TYPES = ("application/json", "multipart/form-data")
MAX_RESPONSE_BYTES = int(os.getenv("MAX_RESPONSE_BYTES", "4194304"))


def configured_services() -> dict[str, bool]:
    return {name: bool(os.getenv(env_name, "").strip()) for name, env_name in SERVICE_ENV.items()}


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.client = httpx.AsyncClient(
        timeout=httpx.Timeout(connect=15.0, read=900.0, write=900.0, pool=15.0),
        follow_redirects=False,
    )
    app.state.schedule_task = asyncio.create_task(schedule_worker(app))
    try:
        yield
    finally:
        app.state.schedule_task.cancel()
        await asyncio.gather(app.state.schedule_task, return_exceptions=True)
        await app.state.client.aclose()


app = FastAPI(
    title="CineAI Live Gateway",
    version="1.0.0",
    description="Authenticated streaming proxy to configured GPU, dubbing, export, and social workers.",
    lifespan=lifespan,
)
app.include_router(youtube_oauth_router)
app.include_router(youtube_upload_router)
app.include_router(youtube_schedule_router)
origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "").split(",") if x.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CineAI-Key", "X-Request-ID"],
    expose_headers=["X-Request-ID"],
    max_age=600,
)


@app.api_route("/healthz", methods=["GET", "POST"])
async def healthz():
    return {"ok": True, "service": "cineai-live-gateway", "workers": configured_services()}


@app.post("/api/v1/jobs/{service}")
async def dispatch_job(service: str, request: Request):
    env_name = SERVICE_ENV.get(service)
    if not env_name:
        raise HTTPException(status_code=404, detail="Unknown worker service")

    shared_key = os.getenv("CINEAI_ACCESS_TOKEN", "").strip()
    if not shared_key:
        raise HTTPException(status_code=503, detail="Gateway is not configured: CINEAI_ACCESS_TOKEN is missing")
    supplied_key = request.headers.get("x-cineai-key", "")
    if not hmac.compare_digest(supplied_key, shared_key):
        raise HTTPException(status_code=401, detail="Invalid CineAI gateway key")

    target = os.getenv(env_name, "").strip()
    if not target:
        raise HTTPException(status_code=503, detail=f"Worker is not configured: {env_name} is missing")

    content_type = request.headers.get("content-type", "").lower()
    if not any(content_type.startswith(kind) for kind in ALLOWED_CONTENT_TYPES):
        raise HTTPException(status_code=415, detail="Send application/json or multipart/form-data")

    request_id = request.headers.get("x-request-id") or str(uuid4())
    upstream_key = os.getenv(f"{service.upper()}_WORKER_TOKEN", "").strip()
    headers = {"Content-Type": request.headers["content-type"], "X-Request-ID": request_id}
    if upstream_key:
        headers["Authorization"] = f"Bearer {upstream_key}"

    try:
        upstream_request = app.state.client.build_request(
            "POST", target, headers=headers, content=request.stream()
        )
        upstream = await app.state.client.send(upstream_request, stream=True)
        body = bytearray()
        async for chunk in upstream.aiter_bytes():
            if len(body) + len(chunk) > MAX_RESPONSE_BYTES:
                await upstream.aclose()
                raise HTTPException(status_code=502, detail="Worker response exceeded MAX_RESPONSE_BYTES")
            body.extend(chunk)
        response_headers = {"X-Request-ID": request_id, "Cache-Control": "no-store"}
        response_type = upstream.headers.get("content-type")
        if response_type:
            response_headers["Content-Type"] = response_type
        status = upstream.status_code
        await upstream.aclose()
        return Response(content=bytes(body), status_code=status, headers=response_headers)
    except HTTPException:
        raise
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail=f"Worker timed out; request id {request_id}") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Worker connection failed; request id {request_id}") from exc


@app.get("/api/v1/services")
async def services(request: Request):
    """Authenticated readiness view; exposes configured flags, never endpoint secrets."""
    shared_key = os.getenv("CINEAI_ACCESS_TOKEN", "").strip()
    supplied_key = request.headers.get("x-cineai-key", "")
    if not shared_key or not hmac.compare_digest(supplied_key, shared_key):
        raise HTTPException(status_code=401, detail="Invalid CineAI gateway key")
    return {"workers": configured_services()}
