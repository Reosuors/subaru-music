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
import android.os.Build;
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

        Bitmap art = null;
        if (artPath != null && !artPath.isEmpty()) {
            try {
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inSampleSize = 2;
                art = BitmapFactory.decodeFile(artPath, o);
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
