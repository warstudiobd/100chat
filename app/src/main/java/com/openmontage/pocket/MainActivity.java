package com.openmontage.pocket;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Iterator;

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
        webView.setWebViewClient(new WebViewClient());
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
            Iterator<String> keys = selectedMedia.keySet().iterator();
            while (keys.hasNext()) if (keys.next().startsWith(slot + ":")) keys.remove();
            for (int i = 0; i < result.length; i++) selectedMedia.put(slot + ":" + i, result[i]);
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
                ArrayList<Uri> attachments = new ArrayList<>(selectedMedia.values());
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
        public void postJson(String requestId, String endpoint, String body) {
            if (body == null || body.length() > 4_000_000) {
                deliverApiResult(requestId, false, 0, "", "Request body is too large");
                return;
            }
            new Thread(() -> {
                HttpsURLConnection connection = null;
                try {
                    URL url = new URL(endpoint);
                    if (!"https".equalsIgnoreCase(url.getProtocol()) || url.getUserInfo() != null) {
                        throw new IllegalArgumentException("Only HTTPS API endpoints are allowed");
                    }
                    connection = (HttpsURLConnection) url.openConnection();
                    connection.setRequestMethod("POST");
                    connection.setConnectTimeout(15_000);
                    connection.setReadTimeout(60_000);
                    connection.setDoOutput(true);
                    connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    connection.setRequestProperty("Accept", "application/json");
                    byte[] payload = body.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                    connection.setFixedLengthStreamingMode(payload.length);
                    try (OutputStream output = connection.getOutputStream()) { output.write(payload); }
                    int status = connection.getResponseCode();
                    InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
                    String response = "";
                    if (stream != null) {
                        try (InputStream input = stream; ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                            byte[] buffer = new byte[8192];
                            int read;
                            while ((read = input.read(buffer)) != -1) {
                                if (bytes.size() + read > 512_000) throw new IllegalStateException("API response is too large");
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
            }, "cineai-api-request").start();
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
            runOnUiThread(selectedMedia::clear);
        }
    }
}
