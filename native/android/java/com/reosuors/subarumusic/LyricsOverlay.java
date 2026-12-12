package com.reosuors.subarumusic;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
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
 * Floating synced-lyrics window drawn over other apps:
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
        void onOverlayClosedByUser();
    }

    private static final Pattern LRC_TAG =
            Pattern.compile("\\[(\\d{1,3}):(\\d{2})(?:[.:](\\d{1,3}))?\\]");

    private final Context ctx;
    private final Host host;
    private final WindowManager wm;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private View root;
    private final SharedPreferences prefs;
    private TextView badge;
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
        prefs = ctx.getSharedPreferences(PlaybackService.PREFS, Context.MODE_PRIVATE);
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
                availableWidth(),
                WindowManager.LayoutParams.WRAP_CONTENT,
                type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        int travel = Math.max(0, screenHeight() - dp(155));
        params.y = Math.round(travel * prefs.getFloat("lyricOverlayY", 0.65f));
        try {
            wm.addView(root, params);
            showing = true;
            root.post(this::keepOnScreen);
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
        badge = null; lineNow = null; lineNext = null;
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, v, ctx.getResources().getDisplayMetrics()));
    }

    private int availableWidth() {
        return Math.min(dp(380), ctx.getResources().getDisplayMetrics().widthPixels - dp(24));
    }

    private int screenHeight() {
        return ctx.getResources().getDisplayMetrics().heightPixels;
    }

    private int maxY() {
        return Math.max(0, screenHeight() - Math.max(dp(110), root.getHeight()) - dp(54));
    }

    private void keepOnScreen() {
        if (!showing || root == null) return;
        params.width = availableWidth();
        params.y = Math.max(0, Math.min(maxY(), params.y));
        try { wm.updateViewLayout(root, params); } catch (IllegalArgumentException ignored) { }
    }

    private void buildView() {
        LinearLayout card = new LinearLayout(ctx) {
            @Override protected void onConfigurationChanged(Configuration config) {
                super.onConfigurationChanged(config);
                post(LyricsOverlay.this::keepOnScreen);
            }
        };
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xF2291742, 0xF2150D23, 0xF23A1229});
        bg.setCornerRadius(dp(19));
        bg.setStroke(dp(1), 0xFFCD88FF);
        card.setBackground(bg);
        card.setElevation(dp(10));
        card.setPadding(dp(12), dp(3), dp(7), dp(11));

        LinearLayout head = new LinearLayout(ctx);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        badge = new TextView(ctx);
        badge.setTextColor(0xFFE1B6FF);
        badge.setTypeface(Typeface.DEFAULT_BOLD);
        badge.setTextSize(12);
        badge.setSingleLine(true);
        badge.setEllipsize(TextUtils.TruncateAt.END);
        badge.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView close = new TextView(ctx);
        close.setText("×");
        close.setTextColor(0xFFFFC2D4);
        close.setTextSize(23);
        close.setGravity(Gravity.CENTER);
        close.setContentDescription(ctx.getString(R.string.subaru_close_lyrics));
        close.setLayoutParams(new LinearLayout.LayoutParams(dp(44), dp(44)));
        close.setOnClickListener(v -> { hide(); host.onOverlayClosedByUser(); });
        head.addView(badge);
        head.addView(close);

        lineNow = new TextView(ctx);
        lineNow.setTextColor(Color.WHITE);
        lineNow.setTextSize(18);
        lineNow.setTypeface(Typeface.DEFAULT_BOLD);
        lineNow.setGravity(Gravity.CENTER);
        lineNow.setMaxLines(3);
        lineNow.setEllipsize(TextUtils.TruncateAt.END);
        lineNow.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG);
        lineNow.setShadowLayer(dp(3), 0, dp(1), 0xFF9A4BFF);
        lineNext = new TextView(ctx);
        lineNext.setTextColor(0xFFC8AFDD);
        lineNext.setTextSize(13);
        lineNext.setGravity(Gravity.CENTER);
        lineNext.setPadding(0, dp(4), 0, 0);
        lineNext.setMaxLines(2);
        lineNext.setEllipsize(TextUtils.TruncateAt.END);
        lineNext.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG);

        card.addView(head);
        card.addView(lineNow);
        card.addView(lineNext);
        root = card;
        card.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
            if (showing && b - t != ob - ot && params.y > maxY()) keepOnScreen();
        });

        final int slop = ViewConfiguration.get(ctx).getScaledTouchSlop();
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
                    if (!moved[0] && Math.abs(dy) <= slop) return true;
                    moved[0] = true;
                    params.y = Math.max(0, Math.min(maxY(), startY[0] + dy));
                    try { wm.updateViewLayout(root, params); } catch (IllegalArgumentException ignored) { }
                    return true;
                case MotionEvent.ACTION_UP:
                    if (moved[0]) prefs.edit().putFloat("lyricOverlayY", (float)params.y / Math.max(1, maxY())).apply();
                    else v.performClick();
                    return true;
                case MotionEvent.ACTION_CANCEL: return true;
                default: return false;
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
            String title = host.currentTitle();
            badge.setText("♪  " + (title == null || title.isEmpty() ? ctx.getString(R.string.subaru_lyrics) : title));
            loadLyrics(trackId, cache);
            lastIndex = -2;
        }
        if (times.isEmpty()) {
            if (lastIndex != -1) {
                lastIndex = -1;
                lineNow.setText(R.string.subaru_no_synced);
                lineNext.setVisibility(View.GONE);
            }
            return;
        }
        long pos = host.positionMs() + 150;
        int low = 0, high = times.size();
        while (low < high) {
            int mid = (low + high) >>> 1;
            if (times.get(mid) <= pos) low = mid + 1; else high = mid;
        }
        int idx = low - 1;
        if (idx == lastIndex) return;
        lastIndex = idx;
        lineNow.setText(idx >= 0 ? texts.get(idx) : "♪ ♪ ♪");
        boolean hasNext = idx + 1 < texts.size();
        lineNext.setVisibility(hasNext ? View.VISIBLE : View.GONE);
        if (hasNext) lineNext.setText(texts.get(idx + 1));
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
