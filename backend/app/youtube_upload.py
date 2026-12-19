"""Private-by-default, resumable YouTube video upload endpoint."""
from __future__ import annotations

import hmac
import os
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse

from app.youtube_oauth import get_youtube_refresh_token

router = APIRouter(prefix="/api/v1/youtube", tags=["YouTube Upload"])
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status"
DEFAULT_MAX_UPLOAD_BYTES = 1_073_741_824


def _require_admin(request: Request) -> None:
    expected = os.getenv("CINEAI_ACCESS_TOKEN", "").strip()
    supplied = request.headers.get("x-cineai-key", "")
    if not expected or not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="Invalid CineAI gateway key")


@router.post("/upload")
async def upload_youtube_video(
    request: Request,
    video: UploadFile = File(...),
    title: str = Form(..., min_length=1, max_length=100),
    description: str = Form("", max_length=5000),
    privacy_status: str = Form("private"),
):
    """Upload one video to the authorized channel. Private visibility is the default."""
    _require_admin(request)
    if privacy_status not in {"private", "unlisted", "public"}:
        raise HTTPException(status_code=422, detail="privacy_status must be private, unlisted, or public")

    max_bytes = int(os.getenv("MAX_YOUTUBE_UPLOAD_BYTES", str(DEFAULT_MAX_UPLOAD_BYTES)))
    size = video.size
    if size is None or size <= 0:
        raise HTTPException(status_code=400, detail="The uploaded video is empty or its size is unknown")
    if size > max_bytes:
        raise HTTPException(status_code=413, detail=f"Video exceeds the configured {max_bytes}-byte upload limit")
    content_type = (video.content_type or "application/octet-stream").lower()
    if not (content_type.startswith("video/") or content_type == "application/octet-stream"):
        raise HTTPException(status_code=415, detail="Upload a video file")

    client_id = os.getenv("YOUTUBE_CLIENT_ID", "").strip()
    client_secret = os.getenv("YOUTUBE_CLIENT_SECRET", "").strip()
    refresh_token = get_youtube_refresh_token()
    if not client_id or not client_secret:
        raise HTTPException(status_code=503, detail="YouTube OAuth client credentials are not configured")
    if not refresh_token:
        raise HTTPException(status_code=409, detail="Connect YouTube before uploading")

    client: httpx.AsyncClient = request.app.state.client
    try:
        token_response = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": client_id,
                "client_secret": client_secret,
                "refresh_token": refresh_token,
                "grant_type": "refresh_token",
            },
            headers={"Accept": "application/json"},
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Could not contact Google's token service") from exc
    if token_response.is_error:
        raise HTTPException(status_code=502, detail="Google could not refresh the YouTube authorization")
    access_token = token_response.json().get("access_token")
    if not access_token:
        raise HTTPException(status_code=502, detail="Google did not return an upload access token")

    metadata = {
        "snippet": {"title": title.strip(), "description": description},
        "status": {"privacyStatus": privacy_status},
    }
    try:
        init_response = await client.post(
            GOOGLE_UPLOAD_URL,
            json=metadata,
            headers={
                "Authorization": f"Bearer {access_token}",
                "X-Upload-Content-Length": str(size),
                "X-Upload-Content-Type": content_type,
            },
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Could not start the YouTube upload") from exc
    if init_response.is_error:
        raise HTTPException(
            status_code=502,
            detail=f"YouTube rejected upload initialization (HTTP {init_response.status_code}); check API access and quota",
        )

    upload_url = init_response.headers.get("location", "")
    parsed_upload_url = urlsplit(upload_url)
    if parsed_upload_url.scheme != "https" or parsed_upload_url.hostname != "www.googleapis.com":
        raise HTTPException(status_code=502, detail="YouTube returned an invalid resumable upload URL")

    async def stream_file():
        while chunk := await video.read(8 * 1024 * 1024):
            yield chunk

    try:
        upload_response = await client.put(
            upload_url,
            content=stream_file(),
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": content_type,
                "Content-Length": str(size),
            },
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="The video transfer to YouTube failed; retry the upload") from exc
    finally:
        await video.close()

    if upload_response.is_error:
        raise HTTPException(
            status_code=502,
            detail=f"YouTube upload failed (HTTP {upload_response.status_code}); no successful upload was confirmed",
        )
    try:
        result = upload_response.json()
        video_id = result["id"]
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(status_code=502, detail="YouTube did not return a completed video record") from exc

    return JSONResponse(
        {
            "uploaded": True,
            "video_id": video_id,
            "watch_url": f"https://youtu.be/{video_id}",
            "privacy_status": privacy_status,
        },
        headers={"Cache-Control": "no-store"},
    )
