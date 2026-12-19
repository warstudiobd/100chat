"""Persistent single-owner queue and in-process scheduled YouTube uploader."""
from __future__ import annotations

import asyncio
import hmac
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from app.youtube_oauth import _database, get_youtube_refresh_token
from app.youtube_upload import YouTubeUploadError, upload_video_stream

router = APIRouter(prefix="/api/v1/youtube/schedules", tags=["YouTube Schedule"])
logger = logging.getLogger(__name__)
MAX_SCHEDULE_UPLOAD_BYTES = 1_073_741_824
POLL_SECONDS = 15


def _require_admin(request: Request) -> None:
    expected = os.getenv("CINEAI_ACCESS_TOKEN", "").strip()
    supplied = request.headers.get("x-cineai-key", "")
    if not expected or not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="Invalid CineAI gateway key")


def _data_dir() -> Path:
    return Path(os.getenv("CINEAI_DATA_DIR", "/data").strip() or "/data")


def _ensure_jobs_table() -> None:
    with _database() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS youtube_scheduled_uploads (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                privacy_status TEXT NOT NULL,
                scheduled_for INTEGER NOT NULL,
                video_path TEXT NOT NULL,
                video_size INTEGER NOT NULL,
                content_type TEXT NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('queued', 'uploading', 'uploaded', 'failed', 'cancelled')),
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                youtube_video_id TEXT,
                last_error TEXT
            )
        """)
        db.execute("CREATE INDEX IF NOT EXISTS idx_youtube_scheduled_due ON youtube_scheduled_uploads(status, scheduled_for)")


def _row_to_json(row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "privacy_status": row["privacy_status"],
        "scheduled_for": datetime.fromtimestamp(row["scheduled_for"], timezone.utc).isoformat(),
        "status": row["status"],
        "created_at": datetime.fromtimestamp(row["created_at"], timezone.utc).isoformat(),
        "youtube_video_id": row["youtube_video_id"],
        "watch_url": f"https://youtu.be/{row['youtube_video_id']}" if row["youtube_video_id"] else None,
        "last_error": row["last_error"],
    }


@router.post("")
async def queue_scheduled_upload(
    request: Request,
    video: UploadFile = File(...),
    title: str = Form(..., min_length=1, max_length=100),
    scheduled_for: datetime = Form(...),
    description: str = Form("", max_length=5000),
    privacy_status: str = Form("private"),
):
    _require_admin(request)
    if scheduled_for.tzinfo is None or scheduled_for.utcoffset() is None:
        raise HTTPException(status_code=422, detail="scheduled_for must include a timezone offset, e.g. 2027-01-01T09:00:00+06:00")
    scheduled_epoch = int(scheduled_for.astimezone(timezone.utc).timestamp())
    now = int(datetime.now(timezone.utc).timestamp())
    if scheduled_epoch < now + 30:
        raise HTTPException(status_code=422, detail="Choose a schedule time at least 30 seconds in the future")
    if privacy_status not in {"private", "unlisted", "public"}:
        raise HTTPException(status_code=422, detail="privacy_status must be private, unlisted, or public")
    if not get_youtube_refresh_token():
        raise HTTPException(status_code=409, detail="Connect YouTube before scheduling an upload")

    size = video.size
    max_bytes = int(os.getenv("MAX_YOUTUBE_UPLOAD_BYTES", str(MAX_SCHEDULE_UPLOAD_BYTES)))
    if size is None or size <= 0:
        await video.close()
        raise HTTPException(status_code=400, detail="The uploaded video is empty or its size is unknown")
    if size > max_bytes:
        await video.close()
        raise HTTPException(status_code=413, detail=f"Video exceeds the configured {max_bytes}-byte upload limit")
    content_type = (video.content_type or "application/octet-stream").lower()
    if not (content_type.startswith("video/") or content_type == "application/octet-stream"):
        await video.close()
        raise HTTPException(status_code=415, detail="Upload a video file")

    job_id = uuid.uuid4().hex
    video_dir = _data_dir() / "scheduled-videos"
    video_dir.mkdir(parents=True, exist_ok=True)
    video_path = video_dir / f"{job_id}.video"
    total = 0
    try:
        with video_path.open("wb") as destination:
            while chunk := await video.read(8 * 1024 * 1024):
                total += len(chunk)
                if total > max_bytes:
                    raise HTTPException(status_code=413, detail="Video exceeds the configured upload limit")
                await asyncio.to_thread(destination.write, chunk)
        if total != size:
            raise HTTPException(status_code=400, detail="Uploaded video size did not match its content length")
    except Exception:
        video_path.unlink(missing_ok=True)
        raise
    finally:
        await video.close()

    _ensure_jobs_table()
    with _database() as db:
        db.execute(
            """INSERT INTO youtube_scheduled_uploads
               (id, title, description, privacy_status, scheduled_for, video_path, video_size,
                content_type, status, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)""",
            (job_id, title.strip(), description, privacy_status, scheduled_epoch, str(video_path), total, content_type, now, now),
        )
        row = db.execute("SELECT * FROM youtube_scheduled_uploads WHERE id = ?", (job_id,)).fetchone()
    return _row_to_json(row)


@router.get("")
async def list_scheduled_uploads(request: Request):
    _require_admin(request)
    _ensure_jobs_table()
    with _database() as db:
        rows = db.execute("SELECT * FROM youtube_scheduled_uploads ORDER BY scheduled_for, created_at").fetchall()
    return {"items": [_row_to_json(row) for row in rows]}


@router.delete("/{job_id}")
async def cancel_scheduled_upload(job_id: str, request: Request):
    _require_admin(request)
    _ensure_jobs_table()
    with _database() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT video_path, status FROM youtube_scheduled_uploads WHERE id = ?", (job_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Scheduled upload not found")
        if row["status"] != "queued":
            raise HTTPException(status_code=409, detail="Only queued uploads can be cancelled")
        db.execute("UPDATE youtube_scheduled_uploads SET status='cancelled', updated_at=? WHERE id=?", (int(datetime.now(timezone.utc).timestamp()), job_id))
        video_path = row["video_path"]
    Path(video_path).unlink(missing_ok=True)
    return {"id": job_id, "status": "cancelled"}


async def process_due_upload(app) -> bool:
    """Claim and process one due job. Returns True if a job was claimed."""
    _ensure_jobs_table()
    now = int(datetime.now(timezone.utc).timestamp())
    with _database() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute(
            "SELECT * FROM youtube_scheduled_uploads WHERE status='queued' AND scheduled_for<=? ORDER BY scheduled_for, created_at LIMIT 1",
            (now,),
        ).fetchone()
        if row is None:
            return False
        db.execute("UPDATE youtube_scheduled_uploads SET status='uploading', updated_at=? WHERE id=? AND status='queued'", (now, row["id"]))
        job = dict(row)

    path = Path(job["video_path"])
    try:
        if not path.is_file() or path.stat().st_size != job["video_size"]:
            raise YouTubeUploadError(410, "Scheduled video file is no longer available")

        async def read_chunks():
            with path.open("rb") as source:
                while chunk := await asyncio.to_thread(source.read, 8 * 1024 * 1024):
                    yield chunk

        video_id = await upload_video_stream(
            app.state.client,
            read_chunks(),
            size=job["video_size"],
            content_type=job["content_type"],
            title=job["title"],
            description=job["description"],
            privacy_status=job["privacy_status"],
        )
        status = "uploaded"
        last_error = None
    except YouTubeUploadError as exc:
        status = "failed"
        last_error = exc.detail[:500]
    except Exception:
        logger.exception("Scheduled YouTube upload failed (job id %s)", job["id"])
        status = "failed"
        last_error = "Unexpected error during upload; inspect backend logs"

    with _database() as db:
        db.execute(
            "UPDATE youtube_scheduled_uploads SET status=?, updated_at=?, youtube_video_id=?, last_error=? WHERE id=?",
            (status, int(datetime.now(timezone.utc).timestamp()), video_id if status == "uploaded" else None, last_error, job["id"]),
        )
    if status == "uploaded":
        path.unlink(missing_ok=True)
    return True


async def schedule_worker(app) -> None:
    """Poll persistent queue while the backend process is running."""
    while True:
        try:
            await process_due_upload(app)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("YouTube schedule polling failed")
        await asyncio.sleep(POLL_SECONDS)
