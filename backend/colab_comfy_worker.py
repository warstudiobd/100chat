"""Temporary, token-protected CineAI adapter for a local ComfyUI in Colab.

This intentionally supports only text-to-video with the tested low-VRAM LTX
workflow. ComfyUI itself should stay bound to localhost; expose only this API
through a temporary HTTPS tunnel. The worker returns a signed video URL instead
of putting media bytes in the gateway response.
"""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import os
import secrets
import time
from pathlib import Path
from typing import Literal
from uuid import UUID

import httpx
from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

COMFY_URL = os.getenv("COMFY_URL", "http://127.0.0.1:8188").rstrip("/")
OUTPUT_DIR = Path(os.getenv("CINEAI_VIDEO_OUTPUT_DIR", "/content/cineai-worker-output"))
FPS = 24
FRAME_COUNT = 25
MAX_WAIT_SECONDS = int(os.getenv("COMFY_MAX_WAIT_SECONDS", "900"))
POLL_INTERVAL_SECONDS = float(os.getenv("COMFY_POLL_INTERVAL_SECONDS", "2"))
OUTPUT_LINK_TTL_SECONDS = int(os.getenv("OUTPUT_LINK_TTL_SECONDS", "86400"))
MODEL_FILE = "ltx-video-2b-v0.9.1-r2-q4_0.gguf"
TEXT_ENCODER_FILE = "t5xxl_fp16-q4_0.gguf"
VAE_FILE = "LTX-Video-VAE-BF16.safetensors"

app = FastAPI(
    title="CineAI Colab ComfyUI Worker",
    version="0.1.0",
    description="Temporary, token-protected adapter from CineAI's video job contract to ComfyUI.",
)


class VideoRequest(BaseModel):
    workflow: Literal["text_to_video"]
    model: str = "LTX-Video"
    prompt: str = Field(min_length=1, max_length=4000)
    negative_prompt: str = Field(default="", max_length=2000)
    aspect_ratio: Literal["16:9", "9:16", "1:1"] = "16:9"
    duration_seconds: float = Field(default=8, gt=0, le=60)
    atmosphere: dict[str, str] = Field(default_factory=dict)
    genre: str = Field(default="", max_length=120)


def _worker_token() -> str:
    token = os.getenv("VIDEO_WORKER_TOKEN", "").strip()
    if not token:
        raise HTTPException(status_code=503, detail="Worker token is not configured")
    return token


def _authorize(authorization: str | None) -> None:
    expected = _worker_token()
    supplied = authorization or ""
    if supplied.startswith("Bearer "):
        supplied = supplied[7:]
    if not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="Invalid worker token")


def _dimensions(aspect_ratio: str) -> tuple[int, int]:
    return {
        "16:9": (512, 320),
        "9:16": (320, 512),
        "1:1": (384, 384),
    }[aspect_ratio]


def build_comfy_prompt(job: VideoRequest, seed: int) -> dict:
    """Translate the Studio video payload into the tested ComfyUI API graph."""
    if job.model.strip().lower() != "ltx-video":
        raise HTTPException(status_code=422, detail="This Colab worker only supports LTX-Video")

    width, height = _dimensions(job.aspect_ratio)
    mood = job.atmosphere.get("lighting_mood", "")
    camera = job.atmosphere.get("camera_style", "")
    additions = [value.strip() for value in (job.genre, mood, camera) if value.strip()]
    prompt = job.prompt.strip()
    if additions:
        prompt = f"{prompt}. Cinematic details: {', '.join(additions)}."

    return {
        "45": {
            "class_type": "UnetLoaderGGUF",
            "inputs": {"unet_name": MODEL_FILE},
        },
        "34": {
            "class_type": "CLIPLoaderGGUF",
            "inputs": {"clip_name": TEXT_ENCODER_FILE, "type": "ltxv"},
        },
        "37": {
            "class_type": "VAELoader",
            "inputs": {"vae_name": VAE_FILE},
        },
        "6": {
            "class_type": "CLIPTextEncode",
            "inputs": {"text": prompt, "clip": ["34", 0]},
        },
        "7": {
            "class_type": "CLIPTextEncode",
            "inputs": {
                "text": job.negative_prompt.strip() or "worst quality, blurry, jittery, distorted",
                "clip": ["34", 0],
            },
        },
        "21": {
            "class_type": "EmptyLTXVLatentVideo",
            "inputs": {"width": width, "height": height, "length": FRAME_COUNT, "batch_size": 1},
        },
        "29": {
            "class_type": "ModelSamplingLTXV",
            "inputs": {
                "model": ["45", 0],
                "latent": ["21", 0],
                "max_shift": 2.05,
                "base_shift": 0.95,
            },
        },
        "35": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["29", 0],
                "positive": ["6", 0],
                "negative": ["7", 0],
                "latent_image": ["21", 0],
                "seed": seed,
                "steps": 20,
                "cfg": 4.0,
                "sampler_name": "euler",
                "scheduler": "normal",
                "denoise": 1.0,
            },
        },
        "8": {
            "class_type": "VAEDecode",
            "inputs": {"samples": ["35", 0], "vae": ["37", 0]},
        },
        "12": {
            "class_type": "SaveAnimatedWEBP",
            "inputs": {
                "images": ["8", 0],
                "filename_prefix": "cineai_ltx",
                "fps": float(FPS),
                "lossless": False,
                "quality": 90,
                "method": "default",
            },
        },
    }


def _convert_webp_to_mp4(source: Path, destination: Path) -> int:
    """Convert the animated WebP to browser-friendly H.264 MP4 via imageio-ffmpeg."""
    try:
        import imageio_ffmpeg
        from PIL import Image, ImageSequence
    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail="Install imageio-ffmpeg and Pillow in the Colab runtime before generating",
        ) from exc

    with Image.open(source) as animation:
        frames = [frame.convert("RGB") for frame in ImageSequence.Iterator(animation)]
    if not frames:
        raise HTTPException(status_code=502, detail="ComfyUI returned an empty animation")

    width, height = frames[0].size
    writer = imageio_ffmpeg.write_frames(
        str(destination),
        (width, height),
        fps=FPS,
        codec="libx264",
        pix_fmt_in="rgb24",
        pix_fmt_out="yuv420p",
        quality=8,
        output_params=["-movflags", "+faststart"],
    )
    try:
        writer.send(None)
        for frame in frames:
            writer.send(frame.tobytes())
    finally:
        writer.close()

    if not destination.is_file() or destination.stat().st_size == 0:
        raise HTTPException(status_code=502, detail="MP4 conversion produced no output")
    return len(frames)


def _signed_file_url(job_id: str, public_base_url: str) -> str:
    base = public_base_url.rstrip("/")
    if not base.startswith("https://"):
        raise HTTPException(status_code=503, detail="PUBLIC_BASE_URL must be an HTTPS tunnel URL")
    expires = int(time.time()) + OUTPUT_LINK_TTL_SECONDS
    message = f"{job_id}:{expires}".encode("utf-8")
    signature = hmac.new(_worker_token().encode("utf-8"), message, hashlib.sha256).hexdigest()
    return f"{base}/files/{job_id}.mp4?expires={expires}&signature={signature}"


@app.get("/healthz")
async def healthz():
    """Unauthenticated liveness only; does not reveal worker configuration."""
    return {"ok": True, "service": "cineai-colab-comfy-worker"}


@app.post("/generate")
async def generate_video(
    job: VideoRequest,
    authorization: str | None = Header(default=None),
):
    _authorize(authorization)
    if job.prompt.strip() == "":
        raise HTTPException(status_code=422, detail="Prompt must not be blank")

    public_base_url = os.getenv("PUBLIC_BASE_URL", "").strip()
    if not public_base_url.startswith("https://"):
        raise HTTPException(status_code=503, detail="PUBLIC_BASE_URL is not configured for HTTPS")

    seed = secrets.randbits(63)
    graph = build_comfy_prompt(job, seed)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    job_id = str(UUID(bytes=secrets.token_bytes(16), version=4))

    timeout = httpx.Timeout(connect=15.0, read=60.0, write=60.0, pool=15.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        try:
            queued = await client.post(
                f"{COMFY_URL}/prompt",
                json={"prompt": graph, "client_id": job_id},
            )
            queued.raise_for_status()
            queued_data = queued.json()
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=502, detail="Could not queue job in local ComfyUI") from exc

        if queued_data.get("node_errors"):
            raise HTTPException(status_code=502, detail={"comfy_node_errors": queued_data["node_errors"]})
        prompt_id = queued_data.get("prompt_id")
        if not prompt_id:
            raise HTTPException(status_code=502, detail="ComfyUI did not return a prompt_id")

        deadline = time.monotonic() + MAX_WAIT_SECONDS
        history_entry = None
        while time.monotonic() < deadline:
            await asyncio.sleep(POLL_INTERVAL_SECONDS)
            try:
                history_response = await client.get(f"{COMFY_URL}/history/{prompt_id}")
                history_response.raise_for_status()
                history = history_response.json()
            except httpx.HTTPError as exc:
                raise HTTPException(status_code=502, detail="Could not read ComfyUI job status") from exc
            history_entry = history.get(prompt_id)
            if history_entry and history_entry.get("status", {}).get("completed"):
                break
        else:
            raise HTTPException(status_code=504, detail="ComfyUI generation timed out")

        status = history_entry.get("status", {}) if history_entry else {}
        if status.get("status_str") != "success":
            raise HTTPException(status_code=502, detail="ComfyUI reported a generation error")

        output_image = None
        for node_output in history_entry.get("outputs", {}).values():
            for item in node_output.get("images", []):
                if item.get("filename", "").lower().endswith(".webp"):
                    output_image = item
                    break
            if output_image:
                break
        if not output_image:
            raise HTTPException(status_code=502, detail="ComfyUI completed without an animated WebP output")

        try:
            media_response = await client.get(
                f"{COMFY_URL}/view",
                params={
                    "filename": output_image["filename"],
                    "subfolder": output_image.get("subfolder", ""),
                    "type": output_image.get("type", "output"),
                },
            )
            media_response.raise_for_status()
        except (httpx.HTTPError, KeyError) as exc:
            raise HTTPException(status_code=502, detail="Could not retrieve ComfyUI output") from exc

    webp_path = OUTPUT_DIR / f"{job_id}.webp"
    mp4_path = OUTPUT_DIR / f"{job_id}.mp4"
    webp_path.write_bytes(media_response.content)
    actual_frames = _convert_webp_to_mp4(webp_path, mp4_path)
    webp_path.unlink(missing_ok=True)

    width, height = _dimensions(job.aspect_ratio)
    return {
        "job_id": job_id,
        "status": "completed",
        "progress": 100,
        "video_url": _signed_file_url(job_id, public_base_url),
        "output_url": _signed_file_url(job_id, public_base_url),
        "mime_type": "video/mp4",
        "width": width,
        "height": height,
        "frames": actual_frames,
        "fps": FPS,
        "duration_seconds": round(actual_frames / FPS, 3),
        "requested_duration_seconds": job.duration_seconds,
        "note": "T4 low-VRAM mode renders a 25-frame test clip; requested duration is not expanded yet.",
    }


@app.get("/files/{job_id}.mp4")
async def get_video(
    job_id: str,
    expires: int = Query(...),
    signature: str = Query(...),
):
    try:
        normalized_id = str(UUID(job_id))
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="File not found") from exc
    if expires < int(time.time()) or expires > int(time.time()) + OUTPUT_LINK_TTL_SECONDS + 60:
        raise HTTPException(status_code=403, detail="Video link expired")
    message = f"{normalized_id}:{expires}".encode("utf-8")
    expected = hmac.new(_worker_token().encode("utf-8"), message, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(signature, expected):
        raise HTTPException(status_code=403, detail="Invalid video signature")

    path = OUTPUT_DIR / f"{normalized_id}.mp4"
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Video file not found")
    return FileResponse(
        path,
        media_type="video/mp4",
        filename=f"{normalized_id}.mp4",
        content_disposition_type="inline",
    )
