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

/**
 * Home-screen widget styled like the now-playing card: cover, title, artist
 * and prev / play-pause / next wired straight to PlaybackService.
 */
public class SubaruWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            manager.updateAppWidget(id, buildViews(context));
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager,
                                          int id, Bundle newOptions) {
        manager.updateAppWidget(id, buildViews(context));
    }

    public static void updateAll(Context context) {
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            int[] ids = manager.getAppWidgetIds(
                    new ComponentName(context, SubaruWidgetProvider.class));
            for (int id : ids) {
                manager.updateAppWidget(id, buildViews(context));
            }
        } catch (Exception ignored) { }
    }

    private static RemoteViews buildViews(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(
                PlaybackService.PREFS, Context.MODE_PRIVATE);
        String title = prefs.getString("title", "Subaru Music");
        String artist = prefs.getString("artist", "");
        String artPath = prefs.getString("artPath", "");
        boolean playing = prefs.getBoolean("playing", false);

        RemoteViews views = new RemoteViews(context.getPackageName(),
                R.layout.widget_subaru);
        views.setTextViewText(R.id.widgetTitle, title);
        views.setTextViewText(R.id.widgetArtist,
                artist == null || artist.isEmpty() ? "☾ Subaru Music" : artist);
        views.setTextViewText(R.id.widgetPlay, playing ? "⏸" : "▶");
        long posMs = prefs.getLong("positionMs", 0);
        long durMs = prefs.getLong("durationMs", 0);
        int progress = durMs > 0
                ? (int) Math.min(1000, Math.max(0, posMs * 1000 / durMs)) : 0;
        views.setProgressBar(R.id.widgetProgress, 1000, progress, false);
        views.setTextViewText(R.id.widgetPos, fmt(posMs));
        views.setTextViewText(R.id.widgetDur, fmt(durMs));

        Bitmap art = null;
        if (artPath != null && !artPath.isEmpty()) {
            try {
                if (artPath.startsWith("content://")) {
                    try (java.io.InputStream in = context.getContentResolver()
                            .openInputStream(Uri.parse(artPath))) {
                        if (in != null) art = BitmapFactory.decodeStream(in);
                    }
                } else {
                    BitmapFactory.Options o = new BitmapFactory.Options();
                    o.inJustDecodeBounds = true;
                    BitmapFactory.decodeFile(artPath, o);
                    int sample = 1;
                    while (o.outWidth / sample > 420 || o.outHeight / sample > 420) {
                        sample *= 2;
                    }
                    BitmapFactory.Options o2 = new BitmapFactory.Options();
                    o2.inSampleSize = sample;
                    art = BitmapFactory.decodeFile(artPath, o2);
                }
            } catch (Exception ignored) { }
        }
        if (art != null) views.setImageViewBitmap(R.id.widgetCover, art);
        else views.setImageViewResource(R.id.widgetCover, R.mipmap.ic_launcher);

        views.setOnClickPendingIntent(R.id.widgetPrev,
                serviceIntent(context, PlaybackService.ACTION_PREV, 11));
        views.setOnClickPendingIntent(R.id.widgetPlay,
                serviceIntent(context, PlaybackService.ACTION_TOGGLE, 12));
        views.setOnClickPendingIntent(R.id.widgetNext,
                serviceIntent(context, PlaybackService.ACTION_NEXT, 13));

        Intent open = context.getPackageManager()
                .getLaunchIntentForPackage(context.getPackageName());
        if (open != null) {
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            views.setOnClickPendingIntent(R.id.widgetRoot,
                    PendingIntent.getActivity(context, 14, open, flags));
        }
        return views;
    }

    private static String fmt(long ms) {
        long sec = Math.max(0, ms / 1000);
        return (sec / 60) + ":" + String.format("%02d", sec % 60);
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
