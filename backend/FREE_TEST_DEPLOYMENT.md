# Free Docker-host test on Hugging Face Spaces

Render asks for a payment card, so this guide switches the temporary test to a Docker Space on Hugging Face. Free CPU availability and account checks can vary. This is not a production publisher: the Space may sleep/restart, and its local filesystem is ephemeral. The generated package is `cineai-hf-space.zip` at the repository root; run `python backend/package_hf_space.py` to rebuild it from the current backend source.

## Create and upload the temporary Space

1. Download `cineai-hf-space.zip` from the workspace to your device, then upload it into a Colab session with `from google.colab import files; files.upload()`.
2. This free-plan path creates a **public** Docker Space named `cineai-youtube-oauth-test`; the backend source code in the ZIP will be visible to anyone. The ZIP contains no access tokens, OAuth client secrets, or gateway keys. Keep all such secrets only in Space Settings. In Hugging Face account settings, create a **write** access token and keep it private. In Colab, install the upload library and run the script below; `getpass` hides the token as you type.

   ```python
   !pip -q install huggingface_hub
   import getpass, zipfile
   from pathlib import Path
   from huggingface_hub import HfApi

   archive = Path('/content/cineai-hf-space.zip')  # adjust if your uploaded filename differs
   destination = Path('/content/cineai-hf-space')
   with zipfile.ZipFile(archive) as zf:
       zf.extractall(destination)

   token = getpass.getpass('Hugging Face write token (hidden): ')
   api = HfApi(token=token)
   username = api.whoami()['name']
   repo_id = f'{username}/cineai-youtube-oauth-test'
   api.create_repo(repo_id=repo_id, repo_type='space', space_sdk='docker', private=False, exist_ok=True)
   api.upload_folder(repo_id=repo_id, repo_type='space', folder_path=str(destination))
   print('Space:', f'https://huggingface.co/spaces/{repo_id}')
   ```

3. Wait for the Space to build. Its service URL is usually `https://USERNAME-cineai-youtube-oauth-test.hf.space` (copy the actual URL shown by Hugging Face if it differs). Check `/healthz`; it should return `"ok": true`. This reports only that the API process is alive, not that a video worker is connected.
4. In **Space Settings → Variables and secrets**, add these values. Do not put them in uploaded files or share them in chat:
   - `PUBLIC_BASE_URL`: the exact Space service origin, with no trailing slash or path, such as `https://USERNAME-cineai-youtube-oauth-test.hf.space`
   - `CINEAI_ACCESS_TOKEN`: generate locally with `python -c "import secrets; print(secrets.token_urlsafe(48))"`
   - `TOKEN_ENCRYPTION_KEY`: generate locally with `python -c "import base64, os; print(base64.urlsafe_b64encode(os.urandom(32)).decode())"`
   - `YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET`: add after creating the Google OAuth Web application client.

   The package sets `CINEAI_DATA_DIR=/tmp/cineai-data`. The data is temporary; restarting/rebuilding can erase the OAuth state and saved refresh token.

## Google OAuth redirect

Once the Space has its final service URL, use this exact URI in Google Cloud → OAuth client → **Authorized redirect URIs**:

```text
https://USERNAME-cineai-youtube-oauth-test.hf.space/api/v1/oauth/youtube/callback
```

Replace the hostname with the actual URL shown by Hugging Face. Leave JavaScript origins blank. Then put the client ID and client secret into the Space's Variables and secrets and restart/rebuild the Space. Never paste the client secret here.

To start consent, send `POST https://YOUR-SPACE-URL/api/v1/oauth/youtube/start` with the header `X-CineAI-Key` set to the `CINEAI_ACCESS_TOKEN` value, then open the returned `authorization_url`. Check status with `GET /api/v1/oauth/youtube/status` using the same header. For a terminal request, enter the key locally in your own environment; do not include it in screenshots or chat.

## Limits

This free test can demonstrate the Google callback while the Space is available. It does not guarantee durable storage or uptime. The Colab GPU worker is still temporary; no automatic daily scheduling, YouTube upload worker, Facebook/Instagram authorization, durable queue, or production publishing is enabled. Do not rely on this test for unattended posting.
