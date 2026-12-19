# Temporary Colab + Quick Tunnel test

Hugging Face returned HTTP 402 for Docker Spaces, including public Spaces: this account needs Pro to run the Docker app. Do not retry Space creation or pay for Pro for this test. The no-card test is this FastAPI service in Colab behind a Cloudflare Quick Tunnel.

This is **temporary only**. Colab can disconnect, its filesystem is ephemeral, and the Quick Tunnel hostname can change. If it changes, update `PUBLIC_BASE_URL` and Google's Authorized redirect URI and reauthorize. The scheduler runs inside the API process and stops when Colab stops. It cannot guarantee unattended daily publishing.

## Update the running Colab service

The latest `cineai-colab-test.zip` adds a private-by-default upload endpoint and a per-video scheduled queue. Download it from the repository's current branch and upload it into the same Colab runtime. Keep the current runtime alive so its encrypted OAuth database in `/content/cineai-data` and in-memory keys remain available.

Run this cell, selecting the updated ZIP when prompted. It updates source files but does not remove `/content/cineai-data`:

```python
from google.colab import files
import zipfile

uploaded_update = files.upload()
archive = next(name for name in uploaded_update if name.endswith('.zip'))
api_process.terminate()
api_process.wait(timeout=10)
with zipfile.ZipFile(archive) as z:
    z.extractall('/content/cineai-hf-space')
```

Then reinstall requirements and restart the API with the same runtime environment variables (which still hold the current tunnel URL, client credentials, and encryption key):

```python
!/content/cineai-venv/bin/pip install -q -r /content/cineai-hf-space/requirements.txt

api_log = open('/content/cineai-api.log', 'a')
api_process = subprocess.Popen(
    ['/content/cineai-venv/bin/python', '-m', 'uvicorn',
     'app.main:app', '--host', '0.0.0.0', '--port', '8001'],
    cwd='/content/cineai-hf-space', env=os.environ.copy(),
    stdout=api_log, stderr=subprocess.STDOUT
)
```

The existing tunnel must still be running on port 8001. Before restarting the API, set the Vercel frontend origin for browser CORS, then confirm `BASE_URL + '/healthz'` returns `"ok": true`:

```python
os.environ['CORS_ORIGINS'] = 'https://openmontage-pocket-studio.vercel.app'
```

## Queue from the Studio Publishing screen

After the updated Studio frontend is deployed, open **Backend Settings** and enable Live mode. Set the YouTube schedule URL to `BASE_URL + '/api/v1/youtube/schedules'`. The gateway key is the Colab environment value `CINEAI_ACCESS_TOKEN`; if you must retrieve it, display/copy it only in your own Colab session and never share it. Save it in the Studio on your private device. In the Publishing screen, select YouTube only, choose the finished MP4, date, and time, then **Add to queue**. The browser sends the file immediately; status refresh polls the backend. Browser access requires the `CORS_ORIGINS` setting above.

The API stores each submitted video under `CINEAI_DATA_DIR` and queues it for a timezone-aware time. The default privacy is `private`. Alternatively, from Colab, upload an MP4 and choose a future ISO timestamp **with an offset**, then submit it:

```python
from google.colab import files
from pathlib import Path
import os, requests

uploaded_video = files.upload()
video_name = next(name for name in uploaded_video if name.lower().endswith('.mp4'))
video_path = Path(video_name)
when = input('Future publish time with timezone, e.g. 2027-01-01T09:00:00+00:00: ')
with video_path.open('rb') as video_file:
    response = requests.post(
        BASE_URL + '/api/v1/youtube/schedules',
        headers={'X-CineAI-Key': os.environ['CINEAI_ACCESS_TOKEN']},
        data={'title': 'CineAI scheduled private test', 'scheduled_for': when, 'privacy_status': 'private'},
        files={'video': (video_path.name, video_file, 'video/mp4')},
        timeout=900,
    )
print(response.status_code, response.json())
```

The queue returns an `id` and `status: queued`. Check statuses with `GET /api/v1/youtube/schedules` and the same `X-CineAI-Key` header. When the scheduled time arrives, the in-process worker uploads the video and reports `uploaded` with a private YouTube watch URL. Keep this Colab runtime connected until then. A runtime reset loses the database, queued video, and OAuth token.

This endpoint queues one video at a time; it does **not** yet automatically pick up completed episodes or create a recurring daily schedule. No Facebook/Instagram publishing is included. This is useful to test the code path only, not for unattended production publishing.
