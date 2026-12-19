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

import java.util.ArrayList;
import java.util.LinkedHashMap;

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
            selectedMedia.keySet().removeIf(key -> key.startsWith(slot + ":"));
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
