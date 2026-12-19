# Temporary Colab + Quick Tunnel test

Hugging Face returned HTTP 402 for Docker Spaces, including public Spaces: this account needs Pro to run the Docker app. Do not retry Space creation or pay for Pro for this test. The no-card option is to run this FastAPI service in Colab behind a Cloudflare Quick Tunnel, as used for the earlier worker test.

This is **temporary only**. Colab can disconnect, its filesystem is ephemeral, and the Quick Tunnel hostname can change. If it changes, update `PUBLIC_BASE_URL` and Google's Authorized redirect URI and reauthorize. This setup does not provide a durable queue or daily scheduler.

## Update the running Colab service

The previous ZIP contains the OAuth callback but not the new upload endpoint. Download `cineai-colab-test.zip` from the repository's current branch and upload it into the same Colab runtime. Keep the current runtime alive so its encrypted OAuth database in `/content/cineai-data` and in-memory keys remain available.

Run this cell, selecting the updated ZIP when prompted. It updates the source files but does not remove `/content/cineai-data`:

```python
from google.colab import files
from pathlib import Path
import zipfile

uploaded = files.upload()
archive = next(name for name in uploaded if name.endswith('.zip'))
api_process.terminate()
api_process.wait(timeout=10)
with zipfile.ZipFile(archive) as z:
    z.extractall('/content/cineai-hf-space')
```

Then reinstall into the existing isolated environment and restart the API with the same runtime environment variables (which still hold your URL, client credentials, and encryption key):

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

The existing tunnel must still be running on port 8001. Confirm `BASE_URL + '/healthz'` responds with `"ok": true` before proceeding.

## Optional private YouTube upload test

The new endpoint uses the encrypted refresh token and uploads one video to the same authorized channel. It defaults to `private`. Make sure the intended MP4 is present in the current Colab runtime. For example, upload it from your device with `files.upload()` and set `video_path` to the uploaded filename:

```python
import os, requests
from pathlib import Path

video_path = Path('/content/your-test-video.mp4')  # set to your actual file
with video_path.open('rb') as video_file:
    response = requests.post(
        BASE_URL + '/api/v1/youtube/upload',
        headers={'X-CineAI-Key': os.environ['CINEAI_ACCESS_TOKEN']},
        data={'title': 'CineAI private test', 'privacy_status': 'private'},
        files={'video': (video_path.name, video_file, 'video/mp4')},
        timeout=900,
    )
print(response.status_code, response.json())
```

A successful response includes a YouTube video ID and watch URL. Check the video's privacy in YouTube Studio; the endpoint default is private. This is an explicit manual upload test, not automated publishing. Do not share gateway keys, Google client secrets, refresh tokens, or the full authorization URL.

## Still not enabled

No automatic daily schedule, durable storage, production backend, Facebook Page or Instagram authorization, or end-to-end social publishing is configured. Colab and Quick Tunnel are temporary, and Google may restrict uploads from an unverified/test OAuth app. Do not rely on this setup for unattended posting.
