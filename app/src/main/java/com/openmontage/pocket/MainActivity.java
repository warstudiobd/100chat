package com.openmontage.pocket;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.database.Cursor;
import android.provider.OpenableColumns;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;
import org.json.JSONArray;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Iterator;
import java.util.UUID;

import javax.net.ssl.HttpsURLConnection;

public final class MainActivity extends Activity {
    private static final int FILE_CHOOSER_REQUEST = 4102;
    private WebView webView;
    private ValueCallback<Uri[]> fileChooserCallback;
    private volatile String activeMediaSlot = "media";
    private final LinkedHashMap<String, Uri> selectedMedia = new LinkedHashMap<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        webView.setBackgroundColor(0xFF101310);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url == null || url.startsWith("file:///android_asset/") || url.startsWith("about:")) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException error) {
                    Toast.makeText(MainActivity.this, "No app can open this link", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
                fileChooserCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_CHOOSER_REQUEST);
                    return true;
                } catch (ActivityNotFoundException error) {
                    fileChooserCallback = null;
                    Toast.makeText(MainActivity.this, "No file picker is available", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });
        webView.addJavascriptInterface(new PocketBridge(), "MontageAndroid");
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_CHOOSER_REQUEST) return;
        Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
        if (result != null) {
            String slot = activeMediaSlot;
            synchronized (selectedMedia) {
                Iterator<String> keys = selectedMedia.keySet().iterator();
                while (keys.hasNext()) if (keys.next().startsWith(slot + ":")) keys.remove();
                for (int i = 0; i < result.length; i++) selectedMedia.put(slot + ":" + i, result[i]);
            }
        }
        if (fileChooserCallback != null) {
            fileChooserCallback.onReceiveValue(result);
            fileChooserCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    private final class PocketBridge {
        @JavascriptInterface
        public void shareText(String text) {
            runOnUiThread(() -> {
                ArrayList<Uri> attachments; synchronized (selectedMedia) { attachments = new ArrayList<>(selectedMedia.values()); }
                Intent send;
                if (attachments.size() == 1) {
                    Uri uri = attachments.get(0);
                    send = new Intent(Intent.ACTION_SEND);
                    String type = getContentResolver().getType(uri);
                    send.setType(type == null ? "*/*" : type);
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                } else if (attachments.size() > 1) {
                    send = new Intent(Intent.ACTION_SEND_MULTIPLE);
                    send.setType("*/*");
                    send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, attachments);
                } else {
                    send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain");
                }
                send.putExtra(Intent.EXTRA_TEXT, text);
                if (!attachments.isEmpty()) {
                    ClipData clip = ClipData.newUri(getContentResolver(), "OpenMontage references", attachments.get(0));
                    for (int i = 1; i < attachments.size(); i++) clip.addItem(new ClipData.Item(attachments.get(i)));
                    send.setClipData(clip);
                }
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(send, "Send OpenMontage request"));
            });
        }

        @JavascriptInterface
        public void postJson(String requestId, String endpoint, String body, String token) {
            if (body == null || body.length() > 4_000_000) {
                deliverApiResult(requestId, false, 0, "", "Request body is too large");
                return;
            }
            new Thread(() -> sendLiveRequest(requestId, endpoint, body, token, null), "cineai-api-request").start();
        }

        @JavascriptInterface
        public void postMultipart(String requestId, String endpoint, String body, String slotsJson, String token) {
            if (body == null || body.length() > 4_000_000) {
                deliverApiResult(requestId, false, 0, "", "Request metadata is too large");
                return;
            }
            new Thread(() -> sendLiveRequest(requestId, endpoint, body, token, slotsJson), "cineai-media-upload").start();
        }

        private void sendLiveRequest(String requestId, String endpoint, String body, String token, String slotsJson) {
            HttpsURLConnection connection = null;
            try {
                URL url = new URL(endpoint);
                if (!"https".equalsIgnoreCase(url.getProtocol()) || url.getUserInfo() != null) {
                    throw new IllegalArgumentException("Only HTTPS API endpoints are allowed");
                }
                connection = (HttpsURLConnection) url.openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(30_000);
                connection.setReadTimeout(900_000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Accept", "application/json");
                if (token != null && !token.isEmpty()) connection.setRequestProperty("X-CineAI-Key", token);

                if (slotsJson == null || slotsJson.isEmpty() || "[]".equals(slotsJson)) {
                    byte[] payload = body.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                    connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    connection.setFixedLengthStreamingMode(payload.length);
                    try (OutputStream output = connection.getOutputStream()) { output.write(payload); }
                } else {
                    String boundary = "----CineAI" + UUID.randomUUID().toString().replace("-", "");
                    connection.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
                    connection.setChunkedStreamingMode(64 * 1024);
                    JSONArray slots = new JSONArray(slotsJson);
                    JSONArray manifest = new JSONArray();
                    try (DataOutputStream output = new DataOutputStream(connection.getOutputStream())) {
                        writeTextPart(output, boundary, "payload", "application/json; charset=utf-8", body);
                        for (int i = 0; i < slots.length(); i++) {
                            String slot = slots.getString(i).replaceAll("[^a-zA-Z0-9_-]", "");
                            Uri uri;
                            synchronized (selectedMedia) { uri = selectedMedia.get(slot + ":0"); }
                            if (uri == null) throw new IllegalStateException("Selected media is no longer available: " + slot);
                            String fileName = displayName(uri);
                            String mime = getContentResolver().getType(uri);
                            if (mime == null) mime = "application/octet-stream";
                            JSONObject item = new JSONObject();
                            item.put("slot", slot);
                            item.put("name", fileName);
                            item.put("type", mime);
                            item.put("size_bytes", fileSize(uri));
                            manifest.put(item);
                        }
                        writeTextPart(output, boundary, "media_manifest", "application/json; charset=utf-8", manifest.toString());
                        for (int i = 0; i < slots.length(); i++) {
                            String slot = slots.getString(i).replaceAll("[^a-zA-Z0-9_-]", "");
                            Uri uri;
                            synchronized (selectedMedia) { uri = selectedMedia.get(slot + ":0"); }
                            String fileName = displayName(uri).replaceAll("[^A-Za-z0-9._-]", "_");
                            String mime = getContentResolver().getType(uri);
                            if (mime == null) mime = "application/octet-stream";
                            output.writeBytes("--" + boundary + "\r\n");
                            output.writeBytes("Content-Disposition: form-data; name=\"media\"; filename=\"" + fileName + "\"\r\n");
                            output.writeBytes("Content-Type: " + mime + "\r\n\r\n");
                            try (InputStream input = getContentResolver().openInputStream(uri)) {
                                if (input == null) throw new IllegalStateException("Could not read selected media: " + fileName);
                                byte[] buffer = new byte[64 * 1024];
                                int read;
                                while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
                            }
                            output.writeBytes("\r\n");
                        }
                        output.writeBytes("--" + boundary + "--\r\n");
                        output.flush();
                    }
                }

                int status = connection.getResponseCode();
                InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
                String response = "";
                if (stream != null) {
                    try (InputStream input = stream; ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                        byte[] buffer = new byte[8192];
                        int read;
                        while ((read = input.read(buffer)) != -1) {
                            if (bytes.size() + read > 4_000_000) throw new IllegalStateException("API response is too large");
                            bytes.write(buffer, 0, read);
                        }
                        response = bytes.toString("UTF-8");
                    }
                }
                deliverApiResult(requestId, status >= 200 && status < 300, status, response, "");
            } catch (Exception error) {
                deliverApiResult(requestId, false, 0, "", error.getMessage() == null ? "Network request failed" : error.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
            }
        }

        private void writeTextPart(DataOutputStream output, String boundary, String name, String type, String value) throws Exception {
            output.writeBytes("--" + boundary + "\r\n");
            output.writeBytes("Content-Disposition: form-data; name=\"" + name + "\"\r\n");
            output.writeBytes("Content-Type: " + type + "\r\n\r\n");
            output.write(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            output.writeBytes("\r\n");
        }

        private long fileSize(Uri uri) {
            try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) {
                    int index = cursor.getColumnIndex(OpenableColumns.SIZE);
                    if (index >= 0 && !cursor.isNull(index)) return cursor.getLong(index);
                }
            } catch (Exception ignored) { }
            return -1L;
        }

        private String displayName(Uri uri) {
            try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) {
                    int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (index >= 0) return cursor.getString(index);
                }
            } catch (Exception ignored) { }
            return uri.getLastPathSegment() == null ? "upload.bin" : uri.getLastPathSegment();
        }

        private void deliverApiResult(String requestId, boolean ok, int status, String body, String error) {
            try {
                JSONObject result = new JSONObject();
                result.put("ok", ok);
                result.put("status", status);
                result.put("body", body);
                result.put("error", error);
                String script = "window.__nativeApiResult && window.__nativeApiResult("
                    + JSONObject.quote(requestId) + "," + JSONObject.quote(result.toString()) + ")";
                runOnUiThread(() -> { if (webView != null) webView.evaluateJavascript(script, null); });
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void copyText(String text) {
            runOnUiThread(() -> {
                android.content.ClipboardManager clipboard =
                    (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                clipboard.setPrimaryClip(android.content.ClipData.newPlainText("OpenMontage request", text));
                Toast.makeText(MainActivity.this, "Request copied", Toast.LENGTH_SHORT).show();
            });
        }

        @JavascriptInterface
        public void setActiveSlot(String slot) {
            activeMediaSlot = slot == null ? "media" : slot.replaceAll("[^a-zA-Z0-9_-]", "");
        }

        @JavascriptInterface
        public void clearAttachments() {
            runOnUiThread(() -> { synchronized (selectedMedia) { selectedMedia.clear(); } });
        }
    }
}
