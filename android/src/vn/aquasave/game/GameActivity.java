package vn.aquasave.game;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Collections;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class GameActivity extends Activity {
    private AppEdition edition;
    private static final int OPEN_BACKUP = 40;
    private static final int SAVE_BACKUP = 41;
    private static final int LOCATION_PERMISSION = 42;
    private static final String WEATHER_HOST = "api.open-meteo.com";
    private static final String CSP = "default-src 'none'; script-src 'unsafe-inline'; "
            + "style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'self' data: blob:; "
            + "worker-src blob:; media-src data: blob:; frame-src 'none'; base-uri 'none'; form-action 'none'";
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private WebView game;
    private boolean roomImmersive;
    private ValueCallback<Uri[]> importSelection;
    private GeolocationPermissions.Callback locationSelection;
    private String locationOrigin;
    private Uri pendingExport;
    private static long anchorWall, anchorElapsed;
    private static boolean clockReady;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        edition = AppEdition.of(this);
        initializeSavingsClock(this);
        FrameLayout root = new FrameLayout(this);
        int backdrop = edition == AppEdition.FISHASH ? Color.rgb(16, 16, 36)
                : edition == AppEdition.STUDIO ? Color.rgb(12, 25, 37) : Color.rgb(11, 18, 32);
        if (edition == AppEdition.STUDIO) {
            if (Build.VERSION.SDK_INT < 35) {
                getWindow().setStatusBarColor(backdrop);
                getWindow().setNavigationBarColor(backdrop);
            }
            // A process restored by Android starts on the dashboard with a fresh WebView.
            if (getRequestedOrientation() != ActivityInfo.SCREEN_ORIENTATION_USER) {
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_USER);
            }
        }
        root.setBackgroundColor(backdrop);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, windowInsets) -> {
                Insets safe = windowInsets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        game = new WebView(this);
        game.setBackgroundColor(backdrop);
        root.addView(game, new FrameLayout.LayoutParams(-1, -1));
        attachSceneSurface(root, game);
        setContentView(root);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true); // Allows reading a URI explicitly chosen in the system picker.
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        WebView.setWebContentsDebuggingEnabled(false);
        game.addJavascriptInterface(new GameBridge(), "AquaSaveAndroid");
        game.setWebViewClient(new LocalPageClient());
        game.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                Uri uri = Uri.parse(origin);
                if (edition != AppEdition.STUDIO || !"https".equals(uri.getScheme()) || !edition.host.equals(uri.getAuthority())) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                } else if (locationSelection == null) {
                    locationSelection = callback;
                    locationOrigin = origin;
                    requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION_PERMISSION);
                } else {
                    callback.invoke(origin, false, false);
                }
            }

            @Override public void onGeolocationPermissionsHidePrompt() {
                locationSelection = null;
                locationOrigin = null;
            }

            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (importSelection != null) importSelection.onReceiveValue(null);
                importSelection = callback;
                Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                open.setType("*/*");
                open.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"});
                try { startActivityForResult(open, OPEN_BACKUP); }
                catch (ActivityNotFoundException e) {
                    importSelection.onReceiveValue(null);
                    importSelection = null;
                    message("Không tìm thấy trình chọn tệp trên điện thoại.");
                }
                return true;
            }
        });
        String route = state == null ? null : state.getString("route");
        if (state != null && state.getString("export") != null) {
            pendingExport = Uri.parse(state.getString("export"));
        }
        String routes = edition == AppEdition.STUDIO ? "ho-ca|bo-tri|cham-soc|cua-hang" : "ho-ca|cua-hang|nhat-ky";
        game.loadUrl(edition.page + (route != null && route.matches(routes) ? "#" + route : ""));
        files.execute(this::removeOldExports);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
    }

    protected void attachSceneSurface(FrameLayout root, WebView game) {}

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode != LOCATION_PERMISSION || locationSelection == null) return;
        GeolocationPermissions.Callback callback = locationSelection;
        String origin = locationOrigin;
        locationSelection = null;
        locationOrigin = null;
        callback.invoke(origin, results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED, false);
    }

    private boolean isPage(Uri uri) {
        return edition.page.equals(uri.buildUpon().fragment(null).build().toString());
    }

    private final class LocalPageClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !isPage(request.getUrl());
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (isPage(uri)) {
                try {
                    String policy = edition == AppEdition.STUDIO
                            ? CSP.replace("connect-src 'self'", "connect-src 'self' https://" + WEATHER_HOST)
                            : CSP;
                    return new WebResourceResponse("text/html", "utf-8", 200, "OK",
                            Collections.singletonMap("Content-Security-Policy", policy), getAssets().open(edition.entryFile));
                } catch (IOException ignored) { }
            }
            if (edition == AppEdition.STUDIO && !request.isForMainFrame() && "GET".equals(request.getMethod())
                    && "https".equals(uri.getScheme()) && WEATHER_HOST.equals(uri.getAuthority())
                    && "/v1/forecast".equals(uri.getPath())) return null;
            String assetPath = uri.getPath();
            if ("https".equals(uri.getScheme()) && edition.host.equals(uri.getAuthority())
                    && assetPath != null && assetPath.matches("/assets/fresh/(models/[a-z0-9_]+[.]glb|(thumbs|sets)/[a-z0-9_]+[.]webp)")) {
                String mime = assetPath.endsWith(".glb") ? "model/gltf-binary" : "image/webp";
                try {
                    return new WebResourceResponse(mime, null, 200, "OK", Collections.emptyMap(),
                            getAssets().open(assetPath.substring("/assets/".length())));
                } catch (IOException ignored) { }
            }
            if ("data".equals(uri.getScheme()) || "blob".equals(uri.getScheme())) return null;
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                    new ByteArrayInputStream(new byte[0]));
        }
    }

    // elapsedRealtime includes sleep and is unaffected by wall-clock changes.
    // A boot counter prevents applying the previous boot's monotonic timestamps.
    private static synchronized void initializeSavingsClock(Activity activity) {
        if (clockReady) return;
        anchorElapsed = SystemClock.elapsedRealtime();
        anchorWall = System.currentTimeMillis();
        int boot = -1;
        try {
            boot = Settings.Global.getInt(activity.getContentResolver(), Settings.Global.BOOT_COUNT, -1);
        } catch (SecurityException ignored) { }
        if (boot >= 0) {
            SharedPreferences prefs = activity.getSharedPreferences("savings_clock", MODE_PRIVATE);
            long elapsed = prefs.getLong("elapsed", -1), wall = prefs.getLong("wall", 0);
            if (boot == prefs.getInt("boot", -1) && elapsed >= 0 && elapsed <= anchorElapsed && wall > 0) {
                anchorWall = wall;
                anchorElapsed = elapsed;
            } else {
                // One small synchronous write per boot makes the anchor survive immediate app restarts.
                prefs.edit().putInt("boot", boot).putLong("elapsed", anchorElapsed)
                        .putLong("wall", anchorWall).commit();
            }
        }
        // Devices that hide BOOT_COUNT keep this anchor for the lifetime of the current process.
        clockReady = true;
    }

    private void setRoomMode(boolean entered) {
        roomImmersive = entered;
        int orientation = entered ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                : ActivityInfo.SCREEN_ORIENTATION_USER;
        if (getRequestedOrientation() != orientation) setRequestedOrientation(orientation);
        setRoomBars(entered);
    }

    private void setRoomBars(boolean entered) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            if (entered) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
            } else {
                bars.show(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(entered
                    ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    : View.SYSTEM_UI_FLAG_VISIBLE);
        }
    }

    private final class GameBridge {
        @JavascriptInterface public boolean locationAccess() {
            return edition == AppEdition.STUDIO
                    && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface public void setRoomImmersive(boolean entered) {
            if (edition == AppEdition.STUDIO) runOnUiThread(() -> setRoomMode(entered));
        }

        @JavascriptInterface public long savingsTimeMillis() {
            return anchorWall + (SystemClock.elapsedRealtime() - anchorElapsed);
        }

        @JavascriptInterface public void exportBackup(String data) {
            if (data == null || data.length() > 20000000) {
                runOnUiThread(() -> message("Bản lưu vượt quá dung lượng cho phép."));
                return;
            }
            files.execute(() -> {
                try {
                    JSONObject backup = new JSONObject(data);
                    int version = backup.optInt("version", -1);
                    if (!edition.backupFormat.equals(backup.getString("format")) || backup.optJSONArray("events") == null
                            || (edition == AppEdition.STUDIO && version != 9 && version != 10)) {
                        throw new JSONException("Wrong edition");
                    }
                } catch (JSONException error) {
                    runOnUiThread(() -> message("Bản lưu không thuộc ứng dụng này."));
                    return;
                }
                String name = edition.filePrefix + "-" + LocalDate.now() + ".json";
                Uri uri = new Uri.Builder().scheme("content").authority(getPackageName() + ".backups")
                        .appendPath(UUID.randomUUID().toString()).appendPath(name).build();
                File temp = BackupProvider.resolve(GameActivity.this, uri);
                try {
                    if (!temp.getParentFile().mkdirs()) throw new IOException("Cannot create export directory");
                    try (FileOutputStream output = new FileOutputStream(temp)) {
                        output.write(data.getBytes(StandardCharsets.UTF_8));
                    }
                    runOnUiThread(() -> { if (!isFinishing() && !isDestroyed()) showExportOptions(uri); });
                } catch (IOException e) {
                    runOnUiThread(() -> message("Không thể tạo bản lưu. Hãy kiểm tra dung lượng còn trống."));
                }
            });
        }
    }

    private void showExportOptions(Uri uri) {
        new AlertDialog.Builder(this).setTitle("Xuất bản lưu hồ cá")
                .setItems(new String[]{"Lưu tệp JSON", "Chia sẻ tệp JSON"}, (dialog, item) -> {
                    try {
                        if (item == 0) {
                            pendingExport = uri;
                            Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                    .setType("application/json").putExtra(Intent.EXTRA_TITLE, uri.getLastPathSegment());
                            startActivityForResult(save, SAVE_BACKUP);
                        } else {
                            Intent share = new Intent(Intent.ACTION_SEND).setType("application/json")
                                    .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            share.setClipData(ClipData.newRawUri(edition.filePrefix, uri));
                            startActivity(Intent.createChooser(share, "Chia sẻ bản lưu hồ cá"));
                        }
                    } catch (ActivityNotFoundException e) {
                        pendingExport = null;
                        message("Không tìm thấy ứng dụng xử lý tệp trên điện thoại.");
                    }
                }).setNegativeButton("Hủy", null).show();
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri selected = result == RESULT_OK && data != null ? data.getData() : null;
        if (selected != null && !"content".equals(selected.getScheme())) selected = null;
        if (request == OPEN_BACKUP) {
            if (importSelection != null) {
                importSelection.onReceiveValue(selected == null ? null : new Uri[]{selected});
                importSelection = null;
            } else if (selected != null) message("Hãy chọn lại tệp cần nhập trong Nhật ký.");
        } else if (request == SAVE_BACKUP) {
            Uri source = pendingExport, destination = selected;
            pendingExport = null;
            if (source != null && destination != null) files.execute(() -> writeExport(source, destination));
        }
    }

    private void writeExport(Uri source, Uri destination) {
        try (FileInputStream in = new FileInputStream(BackupProvider.resolve(this, source));
             OutputStream out = getContentResolver().openOutputStream(destination, "wt")) {
            if (out == null) throw new IOException("Cannot open document");
            byte[] block = new byte[16384];
            int count;
            while ((count = in.read(block)) != -1) out.write(block, 0, count);
        } catch (IOException | RuntimeException e) {
            runOnUiThread(() -> message("Không ghi được bản lưu vào vị trí đã chọn."));
            return;
        }
        runOnUiThread(() -> message("Đã lưu tệp sao lưu hồ cá."));
    }

    private void removeOldExports() {
        File[] dirs = new File(getCacheDir(), "exports").listFiles();
        if (dirs == null) return;
        long expiry = System.currentTimeMillis() - 7L * 24 * 60 * 60 * 1000;
        for (File dir : dirs) {
            if (dir.lastModified() < expiry) {
                File[] backups = dir.listFiles();
                if (backups != null) for (File backup : backups) backup.delete();
                dir.delete();
            }
        }
    }

    private void message(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    private void handleBack() {
        game.evaluateJavascript("(function(){if(window.fishashBack && window.fishashBack())return true;if(window.thuyCanhBack && window.thuyCanhBack())return true;var d=document.querySelector('dialog[open]');"
                + "if(d){d.close();return true;}if(document.body.classList.contains('in-tank')){"
                + "document.querySelector('[data-act=expand]').click();return true;}return false;})()", result -> {
            if ("true".equals(result)) return;
            if (game.canGoBack()) game.goBack();
            else if (game.getUrl() != null && game.getUrl().contains("#") && !game.getUrl().endsWith("#ho-ca")) {
                game.evaluateJavascript("location.replace('#ho-ca')", null);
            } else finish();
        });
    }

    @Override public void onBackPressed() { handleBack(); }
    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && roomImmersive) setRoomBars(true);
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (game.getUrl() != null) state.putString("route", Uri.parse(game.getUrl()).getFragment());
        if (pendingExport != null) state.putString("export", pendingExport.toString());
    }
    @Override protected void onPause() { game.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); game.onResume(); }
    @Override protected void onDestroy() {
        if (importSelection != null) importSelection.onReceiveValue(null);
        files.shutdown();
        game.removeJavascriptInterface("AquaSaveAndroid");
        ((FrameLayout) game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }
}
