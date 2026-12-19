"""Build a portable Colab test bundle from the current backend source."""
from __future__ import annotations

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parent
OUTPUT = REPO_ROOT / "cineai-colab-test.zip"
BUNDLE_README = """# CineAI temporary Colab API test

This bundle contains the FastAPI OAuth callback, manual YouTube upload endpoint, and a per-video scheduled-upload queue. It is for a temporary Colab + Quick Tunnel test only. The OAuth database, queued files, and keys are ephemeral. Uploads default to PRIVATE. A daily schedule rule, automatic queueing of completed episodes, Facebook/Instagram publishing, and production hosting are not included.

Install requirements in an isolated Python environment and run `uvicorn app.main:app --host 0.0.0.0 --port 8001` from this folder. Keep the runtime and tunnel active during the test. See the repository's `backend/FREE_TEST_DEPLOYMENT.md` for setup and security notes.
"""


def main() -> None:
    with ZipFile(OUTPUT, "w", ZIP_DEFLATED) as archive:
        archive.writestr("README.md", BUNDLE_README)
        archive.write(ROOT / "requirements.txt", "requirements.txt")
        for relative in ("app/main.py", "app/youtube_oauth.py", "app/youtube_upload.py", "app/youtube_schedule.py"):
            archive.write(ROOT / relative, relative)
    print(f"Created {OUTPUT} ({OUTPUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
