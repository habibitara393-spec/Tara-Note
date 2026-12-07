package com.taranote.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            final WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setAllowFileAccess(true);

            webView.addJavascriptInterface(new TaraDownloadBridge(), "TaraAndroidBridge");

            webView.setDownloadListener(new DownloadListener() {
                @Override
                public void onDownloadStart(
                    String url,
                    String userAgent,
                    String contentDisposition,
                    String mimetype,
                    long contentLength
                ) {
                    if (url == null) return;
                    final String safeMime = (mimetype != null && !mimetype.isEmpty())
                        ? mimetype
                        : "application/octet-stream";
                    final String guessedName = URLUtil.guessFileName(url, contentDisposition, safeMime);

                    if (url.startsWith("blob:")) {
                        final String escapedUrl = url.replace("'", "\\'");
                        final String escapedName = guessedName.replace("'", "\\'");
                        final String escapedMime = safeMime.replace("'", "\\'");
                        final String script =
                            "(function(){" +
                            "fetch('" + escapedUrl + "')" +
                            ".then(function(r){return r.blob();})" +
                            ".then(function(b){" +
                            "var fr=new FileReader();" +
                            "fr.onloadend=function(){" +
                            "var res=String(fr.result||'');" +
                            "var idx=res.indexOf(',');" +
                            "if(idx!==-1 && window.TaraAndroidBridge){" +
                            "window.TaraAndroidBridge.saveFileBase64('" + escapedName + "','" + escapedMime + "',res.slice(idx+1));" +
                            "}" +
                            "};" +
                            "fr.readAsDataURL(b);" +
                            "}).catch(function(){});" +
                            "})();";
                        webView.evaluateJavascript(script, null);
                    } else if (url.startsWith("data:")) {
                        int commaIdx = url.indexOf(',');
                        if (commaIdx > 0) {
                            String meta = url.substring(5, commaIdx);
                            String resolvedMime = meta.contains(";")
                                ? meta.substring(0, meta.indexOf(';'))
                                : safeMime;
                            String base64Part = url.substring(commaIdx + 1);
                            saveBytesToDevice(guessedName, resolvedMime, Base64.decode(base64Part, Base64.DEFAULT));
                        }
                    }
                }
            });
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    final WebView webView = bridge.getWebView();
                    webView.evaluateJavascript(
                        "(function(){ return typeof window.__taraHandleBack === 'function' ? Boolean(window.__taraHandleBack()) : false; })()",
                        value -> {
                            if ("true".equals(value)) {
                                return;
                            }
                            if (webView.canGoBack()) {
                                webView.goBack();
                            } else {
                                finish();
                            }
                        }
                    );
                } else {
                    finish();
                }
            }
        });
    }

    private String sanitizeFilename(String rawName) {
        if (rawName == null || rawName.trim().isEmpty()) {
            return "tara-note-file.bin";
        }
        String clean = rawName
            .replace("/", "_")
            .replace("\\", "_")
            .replace("..", "_")
            .replaceAll("[\\r\\n\\t:*?\"<>|]", "_")
            .trim();
        return clean.isEmpty() ? "tara-note-file.bin" : clean;
    }

    private void saveBytesToDevice(String filename, String mimeType, byte[] data) {
        final String safeName = sanitizeFilename(filename);
        final String safeMime = (mimeType != null && !mimeType.isEmpty())
            ? mimeType
            : "application/octet-stream";

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/TARA NOTE");
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    try (OutputStream out = resolver.openOutputStream(uri)) {
                        if (out != null) {
                            out.write(data);
                            out.flush();
                        }
                    }
                    values.clear();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    resolver.update(uri, values, null, null);

                    runOnUiThread(() ->
                        Toast.makeText(
                            MainActivity.this,
                            "فایل در پوشه Downloads/TARA NOTE ذخیره شد: " + safeName,
                            Toast.LENGTH_LONG
                        ).show()
                    );
                    return;
                }
            } else {
                File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                File appDir = new File(downloadsDir, "TARA NOTE");
                if (appDir.exists() || appDir.mkdirs()) {
                    File outFile = new File(appDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(data);
                        fos.flush();
                    }
                    runOnUiThread(() ->
                        Toast.makeText(
                            MainActivity.this,
                            "فایل در پوشه Downloads ذخیره شد: " + safeName,
                            Toast.LENGTH_LONG
                        ).show()
                    );
                    return;
                }
            }
        } catch (Exception ignored) {
            // Fall through to FileProvider share sheet if scoped/legacy write failed
        }

        try {
            File cacheFile = new File(getCacheDir(), safeName);
            try (FileOutputStream fos = new FileOutputStream(cacheFile)) {
                fos.write(data);
                fos.flush();
            }
            Uri shareUri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", cacheFile);
            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType(safeMime);
            shareIntent.putExtra(Intent.EXTRA_STREAM, shareUri);
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(() ->
                startActivity(Intent.createChooser(shareIntent, "ذخیره یا اشتراک‌گذاری فایل"))
            );
        } catch (Exception ex) {
            runOnUiThread(() ->
                Toast.makeText(MainActivity.this, "ذخیره فایل ناموفق بود.", Toast.LENGTH_SHORT).show()
            );
        }
    }

    public class TaraDownloadBridge {
        @JavascriptInterface
        public void saveFileBase64(final String filename, final String mimeType, final String base64Content) {
            if (base64Content == null || base64Content.isEmpty()) return;
            try {
                final byte[] bytes = Base64.decode(base64Content, Base64.DEFAULT);
                saveBytesToDevice(filename, mimeType, bytes);
            } catch (Exception ignored) {
                runOnUiThread(() ->
                    Toast.makeText(MainActivity.this, "خطا در پردازش فایل خروجی.", Toast.LENGTH_SHORT).show()
                );
            }
        }
    }
}
