package com.reosuors.subarumusic;

import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Floating synced-lyrics window drawn over other apps (Ahmad's idea):
 * current line highlighted + next line, draggable, small close button.
 * Owned by PlaybackService so it stays in sync and alive with the app
 * closed. Lyrics come from filesDir/lyrics-cache.json, written by the web
 * UI (trackId -> synced LRC text) whenever lyrics are fetched/saved.
 */
public class LyricsOverlay {

    public interface Host {
        String currentTrackId();
        String currentTitle();
        long positionMs();
        boolean isPlaying();
        void onOverlayClosedByUser();
    }

    private static final Pattern LRC_TAG =
            Pattern.compile("\\[(\\d{1,3}):(\\d{2})(?:[.:](\\d{1,3}))?\\]");

    private final Context ctx;
    private final Host host;
    private final WindowManager wm;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private View root;
    private TextView lineNow;
    private TextView lineNext;
    private WindowManager.LayoutParams params;
    private boolean showing = false;

    private String loadedTrackId = null;
    private final List<Long> times = new ArrayList<>();
    private final List<String> texts = new ArrayList<>();
    private int lastIndex = -2;
    private long cacheStamp = 0;

    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            if (!showing) return;
            refresh();
            handler.postDelayed(this, 200);
        }
    };

    public LyricsOverlay(Context ctx, Host host) {
        this.ctx = ctx;
        this.host = host;
        this.wm = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE);
    }

    public static boolean canDraw(Context ctx) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx);
    }

    public boolean isShowing() { return showing; }

    public void show() {
        if (showing || wm == null || !canDraw(ctx)) return;
        buildView();
        int type = Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
        params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        params.y = dp(90);
        try {
            wm.addView(root, params);
            showing = true;
            loadedTrackId = null;
            lastIndex = -2;
            handler.removeCallbacks(ticker);
            handler.post(ticker);
        } catch (Exception ignored) {
            showing = false;
        }
    }

    public void hide() {
        handler.removeCallbacks(ticker);
        if (showing && root != null) {
            try { wm.removeView(root); } catch (Exception ignored) { }
        }
        showing = false;
        root = null;
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, v, ctx.getResources().getDisplayMetrics()));
    }

    private void buildView() {
        LinearLayout card = new LinearLayout(ctx);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{0xE62A1850, 0xE61A0F33, 0xE63D0F22});
        bg.setCornerRadius(dp(22));
        bg.setStroke(dp(1), 0xFF8B5CF6);
        card.setBackground(bg);
        card.setPadding(dp(16), dp(10), dp(16), dp(12));
        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        cardLp.setMargins(dp(14), 0, dp(14), 0);
        card.setLayoutParams(cardLp);

        LinearLayout head = new LinearLayout(ctx);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        TextView badge = new TextView(ctx);
        badge.setText("🎤 ☾ Subaru Music");
        badge.setTextColor(0xFFB9A8D9);
        badge.setTextSize(11);
        badge.setLayoutParams(new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView close = new TextView(ctx);
        close.setText("✕");
        close.setTextColor(Color.WHITE);
        close.setTextSize(16);
        close.setGravity(Gravity.CENTER);
        GradientDrawable closeBg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF8B5CF6, 0xFFFF2E4D});
        closeBg.setShape(GradientDrawable.OVAL);
        close.setBackground(closeBg);
        close.setLayoutParams(new LinearLayout.LayoutParams(dp(30), dp(30)));
        close.setOnClickListener(v -> {
            hide();
            host.onOverlayClosedByUser();
        });
        head.addView(badge);
        head.addView(close);

        lineNow = new TextView(ctx);
        lineNow.setTextColor(Color.WHITE);
        lineNow.setTextSize(19);
        lineNow.setTypeface(Typeface.DEFAULT_BOLD);
        lineNow.setGravity(Gravity.CENTER);
        lineNow.setPadding(0, dp(6), 0, dp(2));
        lineNow.setShadowLayer(8, 0, 0, 0xFF8B5CF6);

        lineNext = new TextView(ctx);
        lineNext.setTextColor(0xFFB9A8D9);
        lineNext.setTextSize(14);
        lineNext.setGravity(Gravity.CENTER);

        card.addView(head);
        card.addView(lineNow);
        card.addView(lineNext);

        LinearLayout wrapper = new LinearLayout(ctx);
        wrapper.setOrientation(LinearLayout.VERTICAL);
        wrapper.addView(card);
        root = wrapper;

        // Drag anywhere on the card (close button keeps its own click).
        final int[] startY = new int[1];
        final float[] startTouchY = new float[1];
        final boolean[] moved = new boolean[1];
        card.setOnTouchListener((v, e) -> {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    startY[0] = params.y;
                    startTouchY[0] = e.getRawY();
                    moved[0] = false;
                    return true;
                case MotionEvent.ACTION_MOVE:
                    int dy = Math.round(e.getRawY() - startTouchY[0]);
                    if (Math.abs(dy) > dp(4)) moved[0] = true;
                    params.y = Math.max(0, startY[0] + dy);
                    try { wm.updateViewLayout(root, params); } catch (Exception ignored) { }
                    return true;
                default:
                    return moved[0];
            }
        });
    }

    private void refresh() {
        String trackId = host.currentTrackId();
        File cache = new File(ctx.getFilesDir(), "lyrics-cache.json");
        long stamp = cache.exists() ? cache.lastModified() : 0;
        if (trackId == null) trackId = "";
        if (!trackId.equals(loadedTrackId) || stamp != cacheStamp) {
            loadedTrackId = trackId;
            cacheStamp = stamp;
            loadLyrics(trackId, cache);
            lastIndex = -2;
        }
        if (times.isEmpty()) {
            if (lastIndex != -1) {
                lastIndex = -1;
                String title = host.currentTitle();
                lineNow.setText(title == null || title.isEmpty()
                        ? "🎤 كلمات عائمة · Floating lyrics" : "🎤 " + title);
                lineNext.setText("ما في كلمات متزامنة لهالأغنية · No synced lyrics for this song");
            }
            return;
        }
        long pos = host.positionMs() + 150;
        int idx = -1;
        for (int i = 0; i < times.size(); i++) {
            if (times.get(i) <= pos) idx = i; else break;
        }
        if (idx == lastIndex) return;
        lastIndex = idx;
        lineNow.setText(idx >= 0 ? texts.get(idx) : "♪ ♪ ♪");
        lineNext.setText(idx + 1 < texts.size() ? texts.get(idx + 1) : "");
    }

    private void loadLyrics(String trackId, File cache) {
        times.clear();
        texts.clear();
        if (trackId.isEmpty() || !cache.exists()) return;
        try {
            byte[] buf = new byte[(int) Math.min(cache.length(), 8 * 1024 * 1024)];
            try (FileInputStream in = new FileInputStream(cache)) {
                int off = 0, n;
                while (off < buf.length && (n = in.read(buf, off, buf.length - off)) > 0) {
                    off += n;
                }
            }
            JSONObject map = new JSONObject(new String(buf, StandardCharsets.UTF_8));
            String lrc = map.optString(trackId, "");
            if (lrc.isEmpty()) return;
            long offset = 0;
            Matcher om = Pattern.compile("\\[offset:([+-]?\\d+)\\]").matcher(lrc);
            if (om.find()) offset = Long.parseLong(om.group(1));
            for (String rawLine : lrc.split("\\r?\\n")) {
                Matcher m = LRC_TAG.matcher(rawLine);
                List<Long> stamps = new ArrayList<>();
                int lastEnd = 0;
                while (m.find()) {
                    long min = Long.parseLong(m.group(1));
                    long sec = Long.parseLong(m.group(2));
                    String frac = m.group(3);
                    long ms = 0;
                    if (frac != null) {
                        ms = Long.parseLong(frac) * (frac.length() == 1 ? 100
                                : frac.length() == 2 ? 10 : 1);
                    }
                    stamps.add(min * 60000 + sec * 1000 + ms + offset);
                    lastEnd = m.end();
                }
                if (stamps.isEmpty()) continue;
                String text = rawLine.substring(lastEnd).trim();
                for (long s : stamps) {
                    times.add(s);
                    texts.add(text.isEmpty() ? "♪" : text);
                }
            }
            // sort by time, keeping texts paired
            List<Integer> order = new ArrayList<>();
            for (int i = 0; i < times.size(); i++) order.add(i);
            Collections.sort(order, (a, b) -> Long.compare(times.get(a), times.get(b)));
            List<Long> t2 = new ArrayList<>();
            List<String> x2 = new ArrayList<>();
            for (int i : order) { t2.add(times.get(i)); x2.add(texts.get(i)); }
            times.clear(); times.addAll(t2);
            texts.clear(); texts.addAll(x2);
        } catch (Exception ignored) {
            times.clear();
            texts.clear();
        }
    }
}
