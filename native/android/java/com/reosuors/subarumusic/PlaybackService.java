package com.reosuors.subarumusic;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.media.audiofx.Equalizer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Foreground playback service: owns the MediaPlayer so music keeps playing
 * with the app backgrounded / screen off, drives the media notification
 * (MediaSession + MediaStyle) and the home-screen widget.
 * All commands arrive as intents from SubaruNativePlugin / notification /
 * widget; state is reported back through a static listener.
 */
public class PlaybackService extends Service {

    public static final String ACTION_SET_QUEUE = "com.reosuors.subarumusic.SET_QUEUE";
    public static final String ACTION_TOGGLE = "com.reosuors.subarumusic.TOGGLE";
    public static final String ACTION_PLAY = "com.reosuors.subarumusic.PLAY";
    public static final String ACTION_PAUSE = "com.reosuors.subarumusic.PAUSE";
    public static final String ACTION_NEXT = "com.reosuors.subarumusic.NEXT";
    public static final String ACTION_PREV = "com.reosuors.subarumusic.PREV";
    public static final String ACTION_SEEK = "com.reosuors.subarumusic.SEEK";
    public static final String ACTION_RATE = "com.reosuors.subarumusic.RATE";
    public static final String ACTION_VOLUME = "com.reosuors.subarumusic.VOLUME";
    public static final String ACTION_SHUFFLE = "com.reosuors.subarumusic.SHUFFLE";
    public static final String ACTION_REPEAT = "com.reosuors.subarumusic.REPEAT";
    public static final String ACTION_EQ = "com.reosuors.subarumusic.EQ";
    public static final String ACTION_STOP = "com.reosuors.subarumusic.STOP";
    public static final String ACTION_INIT = "com.reosuors.subarumusic.INIT";

    private static final String CHANNEL_ID = "subaru_music_playback";
    private static final int NOTIF_ID = 4201;
    public static final String PREFS = "subaru_music";

    public interface StateListener { void onPlaybackState(String json); }
    public static StateListener listener;
    public static String lastStateJson = "{}";

    static class Track {
        String id = "", title = "", artist = "", album = "", path = "", artPath = "";
        long durationMs = 0;
    }

    private MediaPlayer player;
    private MediaSession session;
    private Equalizer equalizer;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private boolean resumeOnFocusGain = false;

    private final List<Track> queue = new ArrayList<>();
    private int index = -1;
    private boolean prepared = false;
    private boolean wantPlay = false;
    private boolean shuffle = false;
    private int repeat = 0; // 0 off, 1 all, 2 one
    private float rate = 1.0f;
    private float volume = 0.9f;
    private float[] eqGainsDb = new float[0];
    private final Random random = new Random();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            emitState();
            if (isPlaying()) handler.postDelayed(this, 500);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createChannel();
        player = new MediaPlayer();
        player.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
        player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build());
        player.setOnPreparedListener(mp -> {
            prepared = true;
            Track t = current();
            if (t != null) t.durationMs = mp.getDuration();
            applyRate();
            applyVolume();
            applyEq();
            updateSessionMetadata();
            if (wantPlay) startPlayback();
            updateNotification();
            emitState();
        });
        player.setOnCompletionListener(mp -> onTrackEnded());
        player.setOnErrorListener((mp, what, extra) -> {
            emitState();
            return true;
        });
        session = new MediaSession(this, "SubaruMusic");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { play(); }
            @Override public void onPause() { pause(); }
            @Override public void onSkipToNext() { next(true); }
            @Override public void onSkipToPrevious() { prev(); }
            @Override public void onSeekTo(long pos) { seekTo(pos); }
            @Override public void onStop() { stopSelf(); }
        });
        session.setActive(true);
        startForegroundWith(buildNotification());
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && intent.getAction() != null) {
            switch (intent.getAction()) {
                case ACTION_SET_QUEUE:
                    setQueue(intent.getStringExtra("queueJson"),
                            intent.getIntExtra("index", 0),
                            intent.getBooleanExtra("autoplay", true));
                    break;
                case ACTION_TOGGLE: toggle(); break;
                case ACTION_PLAY: play(); break;
                case ACTION_PAUSE: pause(); break;
                case ACTION_NEXT: next(true); break;
                case ACTION_PREV: prev(); break;
                case ACTION_SEEK: seekTo(intent.getLongExtra("position", 0)); break;
                case ACTION_RATE:
                    rate = intent.getFloatExtra("rate", 1.0f);
                    if (isPlaying()) applyRate();
                    emitState();
                    break;
                case ACTION_VOLUME:
                    volume = intent.getFloatExtra("volume", 0.9f);
                    applyVolume();
                    break;
                case ACTION_SHUFFLE:
                    shuffle = intent.getBooleanExtra("shuffle", false);
                    emitState();
                    break;
                case ACTION_REPEAT:
                    repeat = intent.getIntExtra("repeat", 0);
                    emitState();
                    break;
                case ACTION_EQ: {
                    String g = intent.getStringExtra("gainsJson");
                    try {
                        JSONArray arr = new JSONArray(g == null ? "[]" : g);
                        eqGainsDb = new float[arr.length()];
                        for (int i = 0; i < arr.length(); i++) eqGainsDb[i] = (float) arr.optDouble(i, 0);
                    } catch (Exception ignored) { }
                    applyEq();
                    break;
                }
                case ACTION_STOP:
                    pause();
                    stopForeground(true);
                    stopSelf();
                    break;
                default:
                    break;
            }
        }
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(ticker);
        if (equalizer != null) { try { equalizer.release(); } catch (Exception ignored) {} }
        if (session != null) { session.setActive(false); session.release(); }
        if (player != null) { try { player.release(); } catch (Exception ignored) {} }
        super.onDestroy();
    }

    // ---------- queue / transport ----------
    private Track current() {
        return (index >= 0 && index < queue.size()) ? queue.get(index) : null;
    }

    private void setQueue(String json, int startIndex, boolean autoplay) {
        queue.clear();
        try {
            JSONArray arr = new JSONArray(json == null ? "[]" : json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                Track t = new Track();
                t.id = o.optString("id");
                t.title = o.optString("title");
                t.artist = o.optString("artist");
                t.album = o.optString("album");
                t.path = o.optString("path");
                t.artPath = o.optString("artPath");
                t.durationMs = (long) (o.optDouble("duration", 0) * 1000);
                queue.add(t);
            }
        } catch (Exception ignored) { }
        if (queue.isEmpty()) { index = -1; emitState(); return; }
        index = Math.max(0, Math.min(startIndex, queue.size() - 1));
        loadCurrent(autoplay);
    }

    private void loadCurrent(boolean autoplay) {
        Track t = current();
        if (t == null) return;
        wantPlay = autoplay;
        prepared = false;
        try {
            player.reset();
            player.setDataSource(t.path);
            player.prepareAsync();
        } catch (Exception e) {
            emitState();
        }
        savePrefs();
        updateSessionMetadata();
        updateNotification();
        SubaruWidgetProvider.updateAll(this);
        emitState();
    }

    private boolean isPlaying() {
        try { return player != null && prepared && player.isPlaying(); }
        catch (Exception e) { return false; }
    }

    private void toggle() { if (isPlaying()) pause(); else play(); }

    private void play() {
        if (current() == null) return;
        wantPlay = true;
        if (prepared) startPlayback();
        emitState();
    }

    private void startPlayback() {
        requestFocus();
        applyRate();
        try { player.start(); } catch (Exception ignored) { }
        handler.removeCallbacks(ticker);
        handler.post(ticker);
        updateSessionState();
        updateNotification();
        savePrefs();
        SubaruWidgetProvider.updateAll(this);
        emitState();
    }

    private void pause() {
        wantPlay = false;
        try { if (prepared && player.isPlaying()) player.pause(); } catch (Exception ignored) { }
        handler.removeCallbacks(ticker);
        updateSessionState();
        updateNotification();
        savePrefs();
        SubaruWidgetProvider.updateAll(this);
        emitState();
    }

    private void next(boolean manual) {
        if (queue.isEmpty()) return;
        int ni;
        if (shuffle && queue.size() > 1) {
            do { ni = random.nextInt(queue.size()); } while (ni == index);
        } else {
            ni = index + 1;
            if (ni >= queue.size()) {
                if (repeat == 1 || manual) ni = 0;
                else { pause(); seekTo(0); return; }
            }
        }
        index = ni;
        loadCurrent(true);
    }

    private void prev() {
        if (queue.isEmpty()) return;
        if (prepared && player.getCurrentPosition() > 4000) { seekTo(0); return; }
        index = (index - 1 + queue.size()) % queue.size();
        loadCurrent(true);
    }

    private void onTrackEnded() {
        if (repeat == 2) {
            seekTo(0);
            wantPlay = true;
            startPlayback();
        } else {
            next(false);
        }
    }

    private void seekTo(long pos) {
        if (!prepared) return;
        try { player.seekTo((int) Math.max(0, pos)); } catch (Exception ignored) { }
        updateSessionState();
        emitState();
    }

    private void applyRate() {
        if (!prepared) return;
        try {
            player.setPlaybackParams(new PlaybackParams().setSpeed(rate).setPitch(1.0f));
        } catch (Exception ignored) { }
    }

    private void applyVolume() {
        try { player.setVolume(volume, volume); } catch (Exception ignored) { }
    }

    private void applyEq() {
        try {
            if (equalizer == null) {
                equalizer = new Equalizer(0, player.getAudioSessionId());
            }
            equalizer.setEnabled(eqGainsDb.length > 0);
            if (eqGainsDb.length == 0) return;
            short bands = equalizer.getNumberOfBands();
            short[] range = equalizer.getBandLevelRange(); // millibels
            for (short b = 0; b < bands; b++) {
                int src = bands == 1 ? 0
                        : Math.round((float) b / (bands - 1) * (eqGainsDb.length - 1));
                int mb = Math.round(eqGainsDb[src] * 100);
                mb = Math.max(range[0], Math.min(range[1], mb));
                equalizer.setBandLevel(b, (short) mb);
            }
        } catch (Exception ignored) { }
    }

    // ---------- audio focus ----------
    private void requestFocus() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                if (focusRequest == null) {
                    focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                            .setAudioAttributes(new AudioAttributes.Builder()
                                    .setUsage(AudioAttributes.USAGE_MEDIA)
                                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                            .setOnAudioFocusChangeListener(this::onFocusChange)
                            .build();
                }
                audioManager.requestAudioFocus(focusRequest);
            } else {
                audioManager.requestAudioFocus(this::onFocusChange,
                        AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
            }
        } catch (Exception ignored) { }
    }

    private void onFocusChange(int change) {
        if (change == AudioManager.AUDIOFOCUS_LOSS
                || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            resumeOnFocusGain = isPlaying();
            pause();
        } else if (change == AudioManager.AUDIOFOCUS_GAIN && resumeOnFocusGain) {
            resumeOnFocusGain = false;
            play();
        }
    }

    // ---------- session / notification / state ----------
    private Bitmap artBitmap(int maxSize) {
        Track t = current();
        if (t == null || t.artPath == null || t.artPath.isEmpty()) return null;
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(t.artPath, o);
            int sample = 1;
            while (o.outWidth / sample > maxSize || o.outHeight / sample > maxSize) sample *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options();
            o2.inSampleSize = sample;
            return BitmapFactory.decodeFile(t.artPath, o2);
        } catch (Exception e) { return null; }
    }

    private void updateSessionMetadata() {
        Track t = current();
        if (t == null || session == null) return;
        MediaMetadata.Builder b = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, t.title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, t.artist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, t.album)
                .putLong(MediaMetadata.METADATA_KEY_DURATION, t.durationMs);
        Bitmap art = artBitmap(512);
        if (art != null) b.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art);
        session.setMetadata(b.build());
        updateSessionState();
    }

    private void updateSessionState() {
        if (session == null) return;
        long pos = 0;
        try { if (prepared) pos = player.getCurrentPosition(); } catch (Exception ignored) { }
        int state = isPlaying() ? PlaybackState.STATE_PLAYING
                : (current() == null ? PlaybackState.STATE_NONE : PlaybackState.STATE_PAUSED);
        session.setPlaybackState(new PlaybackState.Builder()
                .setState(state, pos, isPlaying() ? rate : 0)
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE
                        | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT
                        | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO)
                .build());
    }

    private PendingIntent serviceIntent(String action, int code) {
        Intent i = new Intent(this, PlaybackService.class).setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getService(this, code, i, flags);
    }

    private Notification buildNotification() {
        Track t = current();
        String title = t != null && !t.title.isEmpty() ? t.title : "Subaru Music";
        String artist = t != null ? t.artist : "";
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent content = open != null
                ? PendingIntent.getActivity(this, 0, open, flags) : null;
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_stat_music)
                .setContentTitle(title)
                .setContentText(artist)
                .setContentIntent(content)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)
                .setOngoing(isPlaying())
                .addAction(android.R.drawable.ic_media_previous, "Previous",
                        serviceIntent(ACTION_PREV, 1))
                .addAction(isPlaying() ? android.R.drawable.ic_media_pause
                                : android.R.drawable.ic_media_play,
                        isPlaying() ? "Pause" : "Play", serviceIntent(ACTION_TOGGLE, 2))
                .addAction(android.R.drawable.ic_media_next, "Next",
                        serviceIntent(ACTION_NEXT, 3));
        Bitmap art = artBitmap(384);
        if (art != null) b.setLargeIcon(art);
        if (session != null) {
            b.setStyle(new Notification.MediaStyle()
                    .setMediaSession(session.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2));
        }
        return b.build();
    }

    private void startForegroundWith(Notification n) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIF_ID, n,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, n);
            }
        } catch (Exception e) {
            try { startForeground(NOTIF_ID, n); } catch (Exception ignored) { }
        }
    }

    private void updateNotification() {
        startForegroundWith(buildNotification());
        updateSessionState();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID,
                    "Music playback", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shows the song playing in Subaru Music");
            ch.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private void savePrefs() {
        Track t = current();
        SharedPreferences.Editor e = getSharedPreferences(PREFS, MODE_PRIVATE).edit();
        e.putString("title", t != null ? t.title : "Subaru Music");
        e.putString("artist", t != null ? t.artist : "");
        e.putString("artPath", t != null ? t.artPath : "");
        e.putBoolean("playing", isPlaying());
        e.apply();
    }

    private void emitState() {
        try {
            Track t = current();
            JSONObject o = new JSONObject();
            o.put("playing", isPlaying());
            o.put("index", index);
            o.put("trackId", t != null ? t.id : "");
            o.put("title", t != null ? t.title : "");
            o.put("artist", t != null ? t.artist : "");
            long pos = 0;
            try { if (prepared) pos = player.getCurrentPosition(); } catch (Exception ignored) { }
            o.put("position", pos / 1000.0);
            o.put("duration", t != null ? t.durationMs / 1000.0 : 0);
            o.put("shuffle", shuffle);
            o.put("repeat", repeat);
            o.put("rate", rate);
            lastStateJson = o.toString();
            if (listener != null) listener.onPlaybackState(lastStateJson);
        } catch (Exception ignored) { }
    }

    public static void send(Context ctx, Intent intent) {
        intent.setClass(ctx, PlaybackService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(intent);
            else ctx.startService(intent);
        } catch (Exception e) {
            try { ctx.startService(intent); } catch (Exception ignored) { }
        }
    }
}
