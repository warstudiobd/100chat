"""Build a standalone Hugging Face Docker Space zip from the current backend code."""
from __future__ import annotations

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parent
OUTPUT = REPO_ROOT / "cineai-hf-space.zip"
SPACE_README = """---
title: CineAI OAuth Test API
emoji: \U0001f512
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

Public source code for a temporary, single-owner OAuth callback test service. Do not add secrets to repository files. The service does not generate videos or publish automatically; its local data is ephemeral on free hardware.
"""
DOCKERFILE = """FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 CINEAI_DATA_DIR=/tmp/cineai-data
WORKDIR /srv/cineai
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && mkdir -p /tmp/cineai-data
COPY app ./app
RUN useradd --system --uid 10001 cineai && chown -R cineai:cineai /tmp/cineai-data
USER 10001:10001
EXPOSE 7860
CMD [\"uvicorn\", \"app.main:app\", \"--host\", \"0.0.0.0\", \"--port\", \"7860\"]
"""


def main() -> None:
    with ZipFile(OUTPUT, "w", ZIP_DEFLATED) as archive:
        archive.writestr("README.md", SPACE_README)
        archive.writestr("Dockerfile", DOCKERFILE)
        for relative in ("requirements.txt", "app/main.py", "app/youtube_oauth.py"):
            archive.write(ROOT / relative, relative)
    print(f"Created {OUTPUT} ({OUTPUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
