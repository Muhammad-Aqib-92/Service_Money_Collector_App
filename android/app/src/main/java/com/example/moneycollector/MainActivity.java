package com.example.moneycollector;

import android.Manifest;
import android.app.DownloadManager;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.util.Base64;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.app.ActivityCompat;

import com.getcapacitor.BridgeActivity;

import java.io.File;
import java.io.FileOutputStream;

public class MainActivity extends BridgeActivity {

    private Bundle webViewBundle;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // **FIX**: Final, most robust configuration for ALL web storage mechanisms.
        WebSettings settings = this.bridge.getWebView().getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setDatabasePath(getApplicationContext().getFilesDir().getPath() + "/webdatabases");

        // Restore the WebView state if it was saved
        if (savedInstanceState != null) {
            this.bridge.getWebView().restoreState(savedInstanceState.getBundle("webView"));
        }

        if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
            if (ActivityCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 1);
            }
        }

        this.bridge.getWebView().setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                if (url.startsWith("blob:")) {
                    String getBlobAsBase64Script =
                            "(function() {" +
                                    "    return new Promise((resolve, reject) => {" +
                                    "        fetch('" + url + "')" +
                                    "            .then(res => res.blob())" +
                                    "            .then(blob => {" +
                                    "                const reader = new FileReader();" +
                                    "                reader.onloadend = () => resolve(reader.result);" +
                                    "                reader.onerror = reject;" +
                                    "                reader.readAsDataURL(blob);" +
                                    "            });" +
                                    "    });" +
                                    "})()";

                    bridge.getWebView().evaluateJavascript(getBlobAsBase64Script, new ValueCallback<String>() {
                        @Override
                        public void onReceiveValue(String dataUrl) {
                            if (dataUrl == null || dataUrl.isEmpty() || dataUrl.equals("null")) {
                                Toast.makeText(getApplicationContext(), "Failed to fetch blob data.", Toast.LENGTH_LONG).show();
                                return;
                            }

                            if (dataUrl.startsWith("\"") && dataUrl.endsWith("\"")) {
                                dataUrl = dataUrl.substring(1, dataUrl.length() - 1);
                            }

                            try {
                                String base64Data = dataUrl.substring(dataUrl.indexOf(",") + 1);
                                byte[] fileData = Base64.decode(base64Data, Base64.DEFAULT);

                                String fileName = URLUtil.guessFileName(url, contentDisposition, mimetype);
                                if ("text/csv".equalsIgnoreCase(mimetype) && !fileName.toLowerCase().endsWith(".csv")) {
                                    fileName = "MoneyCollector_Report.csv"; // Provide a predictable, correct name.
                                }

                                File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                                File file = new File(downloadsDir, fileName);

                                try (FileOutputStream fos = new FileOutputStream(file)) {
                                    fos.write(fileData);
                                }

                                DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                                if (dm != null) {
                                    dm.addCompletedDownload(file.getName(), file.getName(), true, mimetype, file.getAbsolutePath(), file.length(), true);
                                }

                                Toast.makeText(getApplicationContext(), "Download complete: " + fileName, Toast.LENGTH_LONG).show();

                            } catch (Exception e) {
                                Toast.makeText(getApplicationContext(), "Error saving file: " + e.getMessage(), Toast.LENGTH_LONG).show();
                            }
                        }
                    });

                } else {
                    try {
                        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                        request.setMimeType(mimetype);
                        String filename = URLUtil.guessFileName(url, contentDisposition, mimetype);
                        request.setTitle(filename);
                        request.setDescription("Downloading file...");
                        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                        request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);
                        DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                        dm.enqueue(request);
                        Toast.makeText(getApplicationContext(), "Download Started", Toast.LENGTH_LONG).show();
                    } catch (Exception e) {
                        Toast.makeText(getApplicationContext(), "Error starting download: " + e.getMessage(), Toast.LENGTH_LONG).show();
                    }
                }
            }
        });
    }

    @Override
    public void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        // Manually save the WebView's state
        Bundle webViewBundle = new Bundle();
        this.bridge.getWebView().saveState(webViewBundle);
        outState.putBundle("webView", webViewBundle);
    }
}
