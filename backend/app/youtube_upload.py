"""Private-by-default, resumable YouTube video upload endpoint and core."""
from __future__ import annotations

import hmac
import os
from collections.abc import AsyncIterable
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse

from app.youtube_oauth import get_youtube_refresh_token

router = APIRouter(prefix="/api/v1/youtube", tags=["YouTube Upload"])
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status"
DEFAULT_MAX_UPLOAD_BYTES = 1_073_741_824


class YouTubeUploadError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _require_admin(request: Request) -> None:
    expected = os.getenv("CINEAI_ACCESS_TOKEN", "").strip()
    supplied = request.headers.get("x-cineai-key", "")
    if not expected or not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="Invalid CineAI gateway key")


async def upload_video_stream(
    client: httpx.AsyncClient,
    chunks: AsyncIterable[bytes],
    *,
    size: int,
    content_type: str,
    title: str,
    description: str,
    privacy_status: str,
) -> str:
    """Perform OAuth refresh and a resumable upload, returning the YouTube video ID."""
    if privacy_status not in {"private", "unlisted", "public"}:
        raise YouTubeUploadError(422, "privacy_status must be private, unlisted, or public")
    if size <= 0:
        raise YouTubeUploadError(400, "The uploaded video is empty")
    max_bytes = int(os.getenv("MAX_YOUTUBE_UPLOAD_BYTES", str(DEFAULT_MAX_UPLOAD_BYTES)))
    if size > max_bytes:
        raise YouTubeUploadError(413, f"Video exceeds the configured {max_bytes}-byte upload limit")
    if not (content_type.startswith("video/") or content_type == "application/octet-stream"):
        raise YouTubeUploadError(415, "Upload a video file")

    client_id = os.getenv("YOUTUBE_CLIENT_ID", "").strip()
    client_secret = os.getenv("YOUTUBE_CLIENT_SECRET", "").strip()
    refresh_token = get_youtube_refresh_token()
    if not client_id or not client_secret:
        raise YouTubeUploadError(503, "YouTube OAuth client credentials are not configured")
    if not refresh_token:
        raise YouTubeUploadError(409, "Connect YouTube before uploading")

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
        raise YouTubeUploadError(502, "Could not contact Google's token service") from exc
    if token_response.is_error:
        raise YouTubeUploadError(502, "Google could not refresh the YouTube authorization")
    try:
        access_token = token_response.json().get("access_token")
    except (ValueError, AttributeError) as exc:
        raise YouTubeUploadError(502, "Google returned an invalid token response") from exc
    if not access_token:
        raise YouTubeUploadError(502, "Google did not return an upload access token")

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
        raise YouTubeUploadError(502, "Could not start the YouTube upload") from exc
    if init_response.is_error:
        raise YouTubeUploadError(
            502,
            f"YouTube rejected upload initialization (HTTP {init_response.status_code}); check API access and quota",
        )

    upload_url = init_response.headers.get("location", "")
    parsed_upload_url = urlsplit(upload_url)
    if parsed_upload_url.scheme != "https" or parsed_upload_url.hostname != "www.googleapis.com":
        raise YouTubeUploadError(502, "YouTube returned an invalid resumable upload URL")

    try:
        upload_response = await client.put(
            upload_url,
            content=chunks,
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": content_type,
                "Content-Length": str(size),
            },
        )
    except httpx.HTTPError as exc:
        raise YouTubeUploadError(502, "The video transfer to YouTube failed; retry the upload") from exc
    if upload_response.is_error:
        raise YouTubeUploadError(
            502,
            f"YouTube upload failed (HTTP {upload_response.status_code}); no successful upload was confirmed",
        )
    try:
        return upload_response.json()["id"]
    except (ValueError, KeyError, TypeError) as exc:
        raise YouTubeUploadError(502, "YouTube did not return a completed video record") from exc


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
    size = video.size
    if size is None or size <= 0:
        await video.close()
        raise HTTPException(status_code=400, detail="The uploaded video is empty or its size is unknown")

    async def stream_file():
        while chunk := await video.read(8 * 1024 * 1024):
            yield chunk

    try:
        video_id = await upload_video_stream(
            request.app.state.client,
            stream_file(),
            size=size,
            content_type=(video.content_type or "application/octet-stream").lower(),
            title=title,
            description=description,
            privacy_status=privacy_status,
        )
    except YouTubeUploadError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    finally:
        await video.close()

    return JSONResponse(
        {
            "uploaded": True,
            "video_id": video_id,
            "watch_url": f"https://youtu.be/{video_id}",
            "privacy_status": privacy_status,
        },
        headers={"Cache-Control": "no-store"},
    )
