package com.reosuors.subarumusic;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.widget.RemoteViews;
import android.view.View;
import java.io.InputStream;
import java.util.Locale;

/**
 * Home-screen widget styled like the now-playing card: cover, title, artist
 * and prev / play-pause / next wired straight to PlaybackService.
 */
public class SubaruWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            manager.updateAppWidget(id, buildViews(context, manager.getAppWidgetOptions(id)));
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager,
                                          int id, Bundle newOptions) {
        manager.updateAppWidget(id, buildViews(context, newOptions));
    }

    public static void updateAll(Context context) {
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            int[] ids = manager.getAppWidgetIds(
                    new ComponentName(context, SubaruWidgetProvider.class));
            for (int id : ids) {
                manager.updateAppWidget(id, buildViews(context, manager.getAppWidgetOptions(id)));
            }
        } catch (Exception ignored) { }
    }

    private static String cachedArtPath = "";
    private static Bitmap cachedArt;

    private static RemoteViews buildViews(Context context, Bundle size) {
        SharedPreferences prefs = context.getSharedPreferences(
                PlaybackService.PREFS, Context.MODE_PRIVATE);
        String title = prefs.getString("title", "Subaru Music");
        String artist = prefs.getString("artist", "");
        String artPath = prefs.getString("artPath", "");
        boolean playing = prefs.getBoolean("playing", false);

        boolean hasTrack = PlaybackService.widgetHasTrack();
        boolean smallWidth = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250) < 225;
        int minHeight = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110);
        // Expanded layout needs about 135dp; below that the horizontal compact
        // layout avoids clipping the text or controls.
        boolean compact = minHeight < 135;
        RemoteViews views = new RemoteViews(context.getPackageName(),
                compact ? R.layout.widget_subaru_compact : R.layout.widget_subaru);
        views.setTextViewText(R.id.widgetTitle, title);
        if (!compact) {
            views.setViewVisibility(R.id.widgetCover, smallWidth ? View.GONE : View.VISIBLE);
            views.setViewVisibility(R.id.widgetBrand, minHeight < 150 ? View.GONE : View.VISIBLE);
            views.setTextViewText(R.id.widgetArtist, !hasTrack
                    ? context.getString(R.string.subaru_open)
                    : artist == null || artist.isEmpty() ? "Subaru Music" : artist);
        } else if (smallWidth) {
            // very small 2x1: keep the title readable, transport shrinks to play
            views.setViewVisibility(R.id.widgetPrev, View.GONE);
            views.setViewVisibility(R.id.widgetNext, View.GONE);
        }
        views.setImageViewResource(R.id.widgetPlay, playing && hasTrack ? R.drawable.widget_pause : R.drawable.widget_play);
        views.setContentDescription(R.id.widgetPlay, context.getString(!hasTrack ? R.string.subaru_open
                : playing ? R.string.subaru_pause : R.string.subaru_play));
        long posMs = prefs.getLong("positionMs", 0);
        long durMs = prefs.getLong("durationMs", 0);
        int progress = durMs > 0
                ? (int) Math.min(1000, Math.max(0, posMs * 1000 / durMs)) : 0;
        views.setProgressBar(R.id.widgetProgress, 1000, progress, false);
        if (!compact) {
            views.setTextViewText(R.id.widgetPos, fmt(posMs));
            views.setTextViewText(R.id.widgetDur, fmt(durMs));
            Bitmap art = smallWidth ? null : artwork(context, artPath);
            if (art != null) views.setImageViewBitmap(R.id.widgetCover, art);
            else views.setImageViewResource(R.id.widgetCover, R.drawable.widget_cover_default);
        }

        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent openApp = open == null ? null : PendingIntent.getActivity(context, 14, open, flags);
        views.setOnClickPendingIntent(R.id.widgetRoot, openApp);
        views.setOnClickPendingIntent(R.id.widgetPrev, hasTrack ? serviceIntent(context, PlaybackService.ACTION_PREV, 11) : null);
        views.setOnClickPendingIntent(R.id.widgetPlay, hasTrack ? serviceIntent(context, PlaybackService.ACTION_TOGGLE, 12) : openApp);
        views.setOnClickPendingIntent(R.id.widgetNext, hasTrack ? serviceIntent(context, PlaybackService.ACTION_NEXT, 13) : null);
        views.setInt(R.id.widgetPrev, "setImageAlpha", hasTrack ? 255 : 105);
        views.setInt(R.id.widgetNext, "setImageAlpha", hasTrack ? 255 : 105);
        return views;
    }

    private static Bitmap artwork(Context context, String path) {
        if (path == null || path.isEmpty()) return null;
        if (path.equals(cachedArtPath) && cachedArt != null) return cachedArt;
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            decode(context, path, bounds);
            if (bounds.outWidth < 1 || bounds.outHeight < 1) return null;
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inSampleSize = 1;
            while (Math.max(bounds.outWidth, bounds.outHeight) / options.inSampleSize > 256) options.inSampleSize *= 2;
            Bitmap image = decode(context, path, options);
            if (image == null) return null;
            int edge = Math.min(image.getWidth(), image.getHeight());
            cachedArt = Bitmap.createBitmap(image, (image.getWidth() - edge) / 2, (image.getHeight() - edge) / 2, edge, edge);
            cachedArtPath = path;
            return cachedArt;
        } catch (Exception ignored) { return null; }
    }

    private static Bitmap decode(Context context, String path, BitmapFactory.Options options) throws Exception {
        if (path.startsWith("content://")) {
            try (InputStream in = context.getContentResolver().openInputStream(Uri.parse(path))) {
                return in == null ? null : BitmapFactory.decodeStream(in, null, options);
            }
        }
        return BitmapFactory.decodeFile(path, options);
    }

    private static String fmt(long ms) {
        long sec = Math.max(0, ms / 1000);
        return (sec / 60) + ":" + String.format(Locale.ROOT, "%02d", sec % 60);
    }

    private static PendingIntent serviceIntent(Context context, String action, int code) {
        Intent i = new Intent(context, PlaybackService.class).setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        // getForegroundService so tapping play from the widget can start the
        // foreground playback service from the background (Android 8+).
        if (Build.VERSION.SDK_INT >= 26) {
            return PendingIntent.getForegroundService(context, code, i, flags);
        }
        return PendingIntent.getService(context, code, i, flags);
    }
}
