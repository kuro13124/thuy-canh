package vn.aquasave.game;

import android.content.res.Configuration;
import android.graphics.Color;
import android.util.Log;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;

import com.unity3d.player.IUnityPlayerLifecycleEvents;
import com.unity3d.player.IUnityPlayerSupport;
import com.unity3d.player.UnityPlayerForActivityOrService;

import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

/** Unity draws the scene below the WebView. The WebView keeps the game's ledger and touch controls. */
public final class UnityGameActivity extends GameActivity implements IUnityPlayerLifecycleEvents, IUnityPlayerSupport {
    private static volatile UnityGameActivity active;
    private final ConcurrentLinkedQueue<String> packets = new ConcurrentLinkedQueue<>();
    private final AtomicInteger queued = new AtomicInteger();
    private final AtomicReference<String> viewPacket = new AtomicReference<>();
    private volatile int epoch;
    private UnityPlayerForActivityOrService player;

    @Override protected void attachSceneSurface(FrameLayout root, WebView web) {
        active = this;
        player = new UnityPlayerForActivityOrService(this, this);
        player.setRunWithoutFocus(true);
        View layer = player.getFrameLayout();
        layer.setFocusable(false);
        layer.setFocusableInTouchMode(false);
        root.addView(layer, 0, new FrameLayout.LayoutParams(-1, -1));
        web.setBackgroundColor(Color.TRANSPARENT);
        web.addJavascriptInterface(new SceneBridge(), "AquaSaveUnity");
        web.requestFocus();
    }

    @Override public UnityPlayerForActivityOrService getUnityPlayerConnection() { return player; }

    public static String nextPacket() {
        UnityGameActivity activity = active;
        if (activity == null) return null;
        String packet = activity.packets.poll();
        if (packet != null) activity.queued.decrementAndGet();
        return packet;
    }

    public static String nextView() {
        UnityGameActivity activity = active;
        return activity == null ? null : activity.viewPacket.getAndSet(null);
    }

    public static void rendered(int epoch) {
        UnityGameActivity activity = active;
        if (activity != null) {
            activity.epoch = epoch;
            if (epoch > 0) Log.i("ThuyCanhUnity", "Scene displayed: " + epoch);
        }
    }

    private final class SceneBridge {
        @JavascriptInterface public void send(String packet) {
            if (packet != null && packet.length() < 16000000) {
                queued.incrementAndGet();
                packets.add(packet);
            }
        }

        @JavascriptInterface public void sendView(String packet) {
            if (packet != null && packet.length() < 2048) viewPacket.set(packet);
        }

        @JavascriptInterface public int pending() { return queued.get(); }
        @JavascriptInterface public int visibleEpoch() { return epoch; }
    }

    @Override protected void onStart() { super.onStart(); if (player != null) player.onStart(); }
    @Override protected void onStop() { if (player != null) player.onStop(); super.onStop(); }
    @Override protected void onPause() { if (player != null) player.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (player != null) player.onResume(); }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (player != null) player.windowFocusChanged(focus);
    }
    @Override public void onConfigurationChanged(Configuration change) {
        super.onConfigurationChanged(change);
        if (player != null) player.configurationChanged(change);
    }
    @Override protected void onDestroy() {
        if (active == this) active = null;
        packets.clear();
        super.onDestroy();
        if (player != null) player.destroy();
    }
    @Override public void onUnityPlayerUnloaded() { finish(); }
    @Override public void onUnityPlayerQuitted() { finish(); }
}
