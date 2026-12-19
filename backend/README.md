# CineAI Live Gateway

This is a **real, fail-closed streaming gateway**, not a video model or a mock worker. It authenticates CineAI clients, streams JSON or multipart uploads to configured workers, and returns the worker's real HTTP status and response. An unset worker returns `503`; the gateway never claims to render or publish by itself.

## Required production services

Provide a GPU host (or hosted provider endpoints) running compatible workers for the tasks you want to use. The gateway routes to these worker contracts:

| CineAI endpoint path | Environment URL | Expected worker |
| --- | --- | --- |
| `/api/v1/jobs/orchestrator` | `OPENMONTAGE_URL` | OpenMontage story/script orchestration |
| `/api/v1/jobs/video` | `VIDEO_WORKER_URL` | LTX-Video, CogVideoX, or your ComfyUI workflow |
| `/api/v1/jobs/swap` | `SWAP_WORKER_URL` | FaceFusion / OpenJutsu |
| `/api/v1/jobs/dub` | `DUB_WORKER_URL` | Open-Dubbing, ASR, translation, TTS and lip sync |
| `/api/v1/jobs/ffmpeg` | `FFMPEG_WORKER_URL` | FFmpeg stitch/export worker |
| `/api/v1/jobs/social` | `SOCIAL_WORKER_URL` | Authorized scheduler for YouTube, Facebook Pages and Instagram |

Each worker URL must accept `POST` with either `application/json` or streamed `multipart/form-data`. Multipart fields are `payload` (the exact CineAI JSON), `media_manifest` (JSON list of slot/name/type/size), and repeated `media` file parts. Workers should return their genuine job response, preferably JSON such as `{ "job_id": "...", "status": "queued", "progress": 0 }`. The gateway forwards the worker response; it does not generate fake progress or output URLs.

The gateway itself **does not bundle** LTX/CogVideoX weights, FaceFusion, Open-Dubbing models, FFmpeg workers, n8n, or social OAuth tokens. Those are separate GPU/worker services, and Facebook/Instagram/YouTube app authorization and reviews remain necessary. The social worker must enforce platform limits and handle retries, token refresh, and scheduled delivery.

## Run on a GPU VPS / private server

1. Copy `.env.example` to `.env` on the server. Generate a strong private `CINEAI_ACCESS_TOKEN`; set worker URLs and optional upstream bearer keys. Do not commit `.env` or paste provider secrets into chat.
2. Set `CORS_ORIGINS` to the exact CineAI website origin. Keep `GATEWAY_BIND=127.0.0.1` and put Caddy/nginx or your VPS provider's HTTPS proxy in front. Expose only HTTPS publicly; use firewall rules and rate limits.
3. Start the gateway:

   ```bash
   cd backend
   docker compose up -d --build
   docker compose logs -f cineai-gateway
   ```

4. In CineAI Settings, set each endpoint to the corresponding HTTPS URL, e.g. `https://api.example.com/api/v1/jobs/video`, and enter the same gateway access key. Turn Live API on. Browser requests require correct CORS; Android uses the native HTTPS bridge.
5. Confirm `GET https://api.example.com/healthz` reports `ok`; it returns only worker configured flags, not credentials. Test actual jobs only after their worker services are reachable.

The built-in gateway key is appropriate only for a private, single-owner setup. Browser storage is not a secret vault: for public/multi-user deployment, put proper user authentication and authorization in front of the gateway and issue per-user sessions instead of sharing one access key.

## Local checks

```bash
python -m pip install -r requirements.txt
python -m compileall -q app
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

`/healthz` is a liveness endpoint. It does not imply that any GPU worker is connected or that a rendering job can succeed.
