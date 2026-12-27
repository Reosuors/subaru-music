package com.reosuors.subarumusic;

import android.Manifest;
import android.app.Activity;
import android.content.ContentUris;
import android.content.pm.ActivityInfo;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Size;
import android.util.AtomicFile;
import android.webkit.MimeTypeMap;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Bridge between the web UI and Android:
 *  - pickMedia: system file picker, copies chosen songs/videos into app
 *    storage and extracts metadata + cover art / video thumbnail.
 *  - scanMedia: MediaStore scan of every audio/video file on the phone
 *    (played in place via content:// URIs, album art cached to files).
 *  - open-with intents (VIEW/SEND audio/*, video/*) delivered to JS.
 *  - floating synced-lyrics overlay toggle + lyrics cache file.
 *  - playback commands forwarded to PlaybackService; state events to JS.
 */
@CapacitorPlugin(name = "SubaruNative", permissions = {
        @Permission(alias = "mediaAudio", strings = {Manifest.permission.READ_MEDIA_AUDIO}),
        @Permission(alias = "mediaVideo", strings = {Manifest.permission.READ_MEDIA_VIDEO}),
        @Permission(alias = "storage", strings = {Manifest.permission.READ_EXTERNAL_STORAGE})
})
public class SubaruNativePlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private JSObject pendingOpen = null;

    @Override
    public void load() {
        PlaybackService.listener = json -> {
            try {
                notifyListeners("state", JSObject.fromJSONObject(new JSONObject(json)));
            } catch (Exception ignored) { }
        };
        // cold start via "Open with"
        Activity a = getActivity();
        if (a != null) handleOpenIntent(a.getIntent(), false);
    }

    @Override
    protected void handleOnStart() {
        super.handleOnStart();
        PlaybackService.setAppVisible(true);
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        PlaybackService.setAppVisible(false);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        handleOpenIntent(intent, true);
    }

    // ---------- open-with ----------
    private void handleOpenIntent(Intent intent, boolean warm) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(action)) {
            uri = intent.getData();
        } else if (Intent.ACTION_SEND.equals(action)) {
            if (Build.VERSION.SDK_INT >= 33) {
                uri = intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
            } else {
                @SuppressWarnings("deprecation")
                Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                uri = u;
            }
        }
        if (uri == null) return;
        String mime = intent.getType();
        if (mime == null) {
            try { mime = getContext().getContentResolver().getType(uri); }
            catch (Exception ignored) { }
        }
        final Uri fUri = uri;
        final String fMime = mime == null ? "" : mime;
        // keep read access for later playback where the grant allows it
        try {
            getContext().getContentResolver().takePersistableUriPermission(
                    fUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception ignored) { }
        io.execute(() -> {
            try {
                JSObject item = describeUri(fUri, fMime);
                if (item == null) return;
                pendingOpen = item;
                if (warm) notifyListeners("openMedia", item);
            } catch (Exception ignored) { }
        });
    }

    @PluginMethod
    public void getPendingOpen(PluginCall call) {
        JSObject ret = new JSObject();
        if (pendingOpen != null) ret.put("item", pendingOpen);
        pendingOpen = null;
        call.resolve(ret);
    }

    /** Metadata for an external content:// uri (open-with), played in place. */
    private JSObject describeUri(Uri uri, String mime) throws Exception {
        String name = queryName(uri);
        long size = querySize(uri);
        boolean video = mime.startsWith("video");
        String base = name != null ? name.replaceFirst("\\.[^.]+$", "") : "Unknown";
        String title = base, artist = "", album = "";
        double duration = 0;
        String artPath = "";
        String id = "open-" + Integer.toHexString(uri.toString().hashCode());
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            mmr.setDataSource(getContext(), uri);
            String t = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE);
            String ar = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST);
            String al = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM);
            String du = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            String hasVideo = mmr.extractMetadata(
                    MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO);
            if ("yes".equals(hasVideo)) video = true;
            if (t != null && !t.trim().isEmpty()) title = t.trim();
            if (ar != null) artist = ar.trim();
            if (al != null) album = al.trim();
            if (du != null) duration = Long.parseLong(du) / 1000.0;
            artPath = saveArt(mmr, id, video);
        } catch (Exception ignored) {
        } finally {
            try { mmr.release(); } catch (Exception ignored) { }
        }
        JSObject item = new JSObject();
        item.put("id", id);
        item.put("kind", video ? "video" : "audio");
        item.put("name", name != null ? name : base);
        item.put("title", title);
        item.put("artist", artist);
        item.put("album", album);
        item.put("duration", duration);
        item.put("path", uri.toString());
        item.put("artPath", artPath);
        item.put("size", size);
        item.put("source", "open");
        return item;
    }

    private String saveArt(MediaMetadataRetriever mmr, String id, boolean video) {
        try {
            File artDir = new File(getContext().getFilesDir(), "art");
            if (!artDir.exists()) artDir.mkdirs();
            File f = new File(artDir, id + ".jpg");
            if (video) {
                Bitmap frame = mmr.getFrameAtTime(1000000,
                        MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                if (frame == null) return "";
                try (FileOutputStream fos = new FileOutputStream(f)) {
                    frame.compress(Bitmap.CompressFormat.JPEG, 82, fos);
                }
                frame.recycle();
                return f.getAbsolutePath();
            }
            byte[] pic = mmr.getEmbeddedPicture();
            if (pic == null || pic.length == 0) return "";
            try (FileOutputStream fos = new FileOutputStream(f)) {
                fos.write(pic);
            }
            return f.getAbsolutePath();
        } catch (Exception e) {
            return "";
        }
    }

    // ---------- device scan (MediaStore) ----------
    @PluginMethod
    public void scanMedia(PluginCall call) {
        String type = call.getString("type", "audio");
        String alias = Build.VERSION.SDK_INT >= 33
                ? ("video".equals(type) ? "mediaVideo" : "mediaAudio")
                : "storage";
        if (getPermissionState(alias) == PermissionState.GRANTED) {
            doScan(call, type);
        } else {
            requestPermissionForAlias(alias, call, "scanPermCallback");
        }
    }

    @PermissionCallback
    private void scanPermCallback(PluginCall call) {
        String type = call.getString("type", "audio");
        String alias = Build.VERSION.SDK_INT >= 33
                ? ("video".equals(type) ? "mediaVideo" : "mediaAudio")
                : "storage";
        if (getPermissionState(alias) == PermissionState.GRANTED) {
            doScan(call, type);
        } else {
            JSObject ret = new JSObject();
            ret.put("items", new JSArray());
            ret.put("denied", true);
            call.resolve(ret);
        }
    }

    private void doScan(PluginCall call, String type) {
        io.execute(() -> {
            JSArray items = new JSArray();
            try {
                if ("video".equals(type)) scanVideos(items);
                else scanAudio(items);
            } catch (Exception ignored) { }
            JSObject ret = new JSObject();
            ret.put("items", items);
            call.resolve(ret);
        });
    }

    private void scanAudio(JSArray items) {
        Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String[] proj = {
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.ALBUM_ID,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.DISPLAY_NAME
        };
        Map<Long, String> artByAlbum = new HashMap<>();
        try (Cursor c = getContext().getContentResolver().query(
                collection, proj, MediaStore.Audio.Media.DURATION + " > 0",
                null, MediaStore.Audio.Media.TITLE + " ASC")) {
            if (c == null) return;
            int iId = c.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
            int iTitle = c.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
            int iArtist = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
            int iAlbum = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
            int iAlbumId = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID);
            int iDur = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
            int iSize = c.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE);
            int iName = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME);
            while (c.moveToNext()) {
                long mediaId = c.getLong(iId);
                Uri uri = ContentUris.withAppendedId(collection, mediaId);
                long albumId = c.getLong(iAlbumId);
                String artPath = artByAlbum.get(albumId);
                if (artPath == null) {
                    artPath = cacheAlbumArt(uri, albumId);
                    artByAlbum.put(albumId, artPath);
                }
                String name = c.getString(iName);
                String title = c.getString(iTitle);
                String artist = c.getString(iArtist);
                if (artist != null && artist.equals(MediaStore.UNKNOWN_STRING)) artist = "";
                JSObject item = new JSObject();
                item.put("id", "dev-a-" + mediaId);
                item.put("kind", "audio");
                item.put("name", name != null ? name : (title != null ? title : ""));
                item.put("title", title != null && !title.isEmpty() ? title
                        : (name != null ? name.replaceFirst("\\.[^.]+$", "") : "Unknown"));
                item.put("artist", artist != null ? artist : "");
                item.put("album", c.getString(iAlbum) != null ? c.getString(iAlbum) : "");
                item.put("duration", c.getLong(iDur) / 1000.0);
                item.put("path", uri.toString());
                item.put("artPath", artPath);
                item.put("size", c.getLong(iSize));
                item.put("source", "device");
                items.put(item);
            }
        }
    }

    private String cacheAlbumArt(Uri audioUri, long albumId) {
        try {
            File artDir = new File(getContext().getFilesDir(), "art");
            if (!artDir.exists()) artDir.mkdirs();
            File f = new File(artDir, "album-" + albumId + ".jpg");
            if (f.exists() && f.length() > 0) return f.getAbsolutePath();
            Bitmap bmp = null;
            if (Build.VERSION.SDK_INT >= 29) {
                try {
                    bmp = getContext().getContentResolver()
                            .loadThumbnail(audioUri, new Size(320, 320), null);
                } catch (Exception ignored) { }
            }
            if (bmp == null) {
                Uri artUri = ContentUris.withAppendedId(
                        Uri.parse("content://media/external/audio/albumart"), albumId);
                try (InputStream in = getContext().getContentResolver()
                        .openInputStream(artUri)) {
                    if (in != null) bmp = BitmapFactory.decodeStream(in);
                } catch (Exception ignored) { }
            }
            if (bmp == null) return "";
            try (FileOutputStream fos = new FileOutputStream(f)) {
                bmp.compress(Bitmap.CompressFormat.JPEG, 85, fos);
            }
            bmp.recycle();
            return f.getAbsolutePath();
        } catch (Exception e) {
            return "";
        }
    }

    private void scanVideos(JSArray items) {
        Uri collection = MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
        String[] proj = {
                MediaStore.Video.Media._ID,
                MediaStore.Video.Media.TITLE,
                MediaStore.Video.Media.DURATION,
                MediaStore.Video.Media.SIZE,
                MediaStore.Video.Media.DISPLAY_NAME
        };
        try (Cursor c = getContext().getContentResolver().query(
                collection, proj, MediaStore.Video.Media.DURATION + " > 0",
                null, MediaStore.Video.Media.TITLE + " ASC")) {
            if (c == null) return;
            int iId = c.getColumnIndexOrThrow(MediaStore.Video.Media._ID);
            int iTitle = c.getColumnIndexOrThrow(MediaStore.Video.Media.TITLE);
            int iDur = c.getColumnIndexOrThrow(MediaStore.Video.Media.DURATION);
            int iSize = c.getColumnIndexOrThrow(MediaStore.Video.Media.SIZE);
            int iName = c.getColumnIndexOrThrow(MediaStore.Video.Media.DISPLAY_NAME);
            while (c.moveToNext()) {
                long mediaId = c.getLong(iId);
                Uri uri = ContentUris.withAppendedId(collection, mediaId);
                String name = c.getString(iName);
                String title = c.getString(iTitle);
                JSObject item = new JSObject();
                item.put("id", "dev-v-" + mediaId);
                item.put("kind", "video");
                item.put("name", name != null ? name : (title != null ? title : ""));
                item.put("title", title != null && !title.isEmpty() ? title
                        : (name != null ? name.replaceFirst("\\.[^.]+$", "") : "Unknown"));
                item.put("artist", "");
                item.put("album", "");
                item.put("duration", c.getLong(iDur) / 1000.0);
                item.put("path", uri.toString());
                item.put("artPath", cacheVideoThumb(uri, mediaId));
                item.put("size", c.getLong(iSize));
                item.put("source", "device");
                items.put(item);
            }
        }
    }

    private String cacheVideoThumb(Uri videoUri, long mediaId) {
        try {
            File artDir = new File(getContext().getFilesDir(), "art");
            if (!artDir.exists()) artDir.mkdirs();
            File f = new File(artDir, "vthumb-" + mediaId + ".jpg");
            if (f.exists() && f.length() > 0) return f.getAbsolutePath();
            Bitmap bmp = null;
            if (Build.VERSION.SDK_INT >= 29) {
                try {
                    bmp = getContext().getContentResolver()
                            .loadThumbnail(videoUri, new Size(480, 270), null);
                } catch (Exception ignored) { }
            }
            if (bmp == null) {
                MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                try {
                    mmr.setDataSource(getContext(), videoUri);
                    bmp = mmr.getFrameAtTime(1000000,
                            MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                } catch (Exception ignored) {
                } finally {
                    try { mmr.release(); } catch (Exception ignored) { }
                }
            }
            if (bmp == null) return "";
            try (FileOutputStream fos = new FileOutputStream(f)) {
                bmp.compress(Bitmap.CompressFormat.JPEG, 82, fos);
            }
            bmp.recycle();
            return f.getAbsolutePath();
        } catch (Exception e) {
            return "";
        }
    }

    /** Copy a content:// video into app storage so the WebView can play it. */
    @PluginMethod
    public void materialize(PluginCall call) {
        String uriStr = call.getString("uri", "");
        String id = call.getString("id", UUID.randomUUID().toString());
        io.execute(() -> {
            JSObject ret = new JSObject();
            try {
                Uri uri = Uri.parse(uriStr);
                String name = queryName(uri);
                String ext = "mp4";
                if (name != null && name.contains(".")) {
                    ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase();
                }
                File dir = new File(getContext().getFilesDir(), "media");
                if (!dir.exists()) dir.mkdirs();
                File dest = new File(dir, id + "." + ext);
                if (!dest.exists() || dest.length() == 0) {
                    try (InputStream in = getContext().getContentResolver()
                            .openInputStream(uri);
                         OutputStream out = new FileOutputStream(dest)) {
                        if (in == null) throw new Exception("no stream");
                        byte[] buf = new byte[256 * 1024];
                        int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    }
                }
                ret.put("path", dest.getAbsolutePath());
            } catch (Exception e) {
                ret.put("path", "");
                ret.put("error", String.valueOf(e.getMessage()));
            }
            call.resolve(ret);
        });
    }

    // ---------- floating lyrics ----------
    @PluginMethod
    public void saveLyricsCache(PluginCall call) {
        String json = call.getString("json", "{}");
        io.execute(() -> {
            try {
                AtomicFile file = new AtomicFile(new File(getContext().getFilesDir(), "lyrics-cache.json"));
                FileOutputStream stream = file.startWrite();
                try {
                    stream.write(json.getBytes(StandardCharsets.UTF_8));
                    file.finishWrite(stream);
                } catch (Exception error) {
                    file.failWrite(stream);
                    throw error;
                }
                call.resolve();
            } catch (Exception e) { call.reject("Could not save offline lyrics", e); }
        });
    }

    @PluginMethod
    public void setFloatingLyrics(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        JSObject ret = new JSObject();
        if (enabled && !LyricsOverlay.canDraw(getContext())) {
            ret.put("granted", false);
            ret.put("enabled", false);
            call.resolve(ret);
            // send him to the system "draw over other apps" screen
            try {
                Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            } catch (Exception ignored) { }
            return;
        }
        Intent i = new Intent(PlaybackService.ACTION_LYRICS_OVERLAY);
        i.putExtra("enabled", enabled);
        PlaybackService.send(getContext(), i);
        ret.put("granted", true);
        ret.put("enabled", enabled);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33) {
            Activity a = getActivity();
            if (a != null && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7001);
            }
        }
        call.resolve();
    }

    // ---------- media import (file picker, copies into app storage) ----------
    @PluginMethod
    public void pickMedia(PluginCall call) {
        String type = call.getString("type", "audio");
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("video".equals(type) ? "video/*" : "audio/*");
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivityForResult(call, intent, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        List<Uri> uris = new ArrayList<>();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Intent data = result.getData();
            if (data.getClipData() != null) {
                for (int i = 0; i < data.getClipData().getItemCount(); i++) {
                    uris.add(data.getClipData().getItemAt(i).getUri());
                }
            } else if (data.getData() != null) {
                uris.add(data.getData());
            }
        }
        String type = call.getString("type", "audio");
        io.execute(() -> {
            JSArray items = new JSArray();
            for (Uri uri : uris) {
                try {
                    JSObject item = importOne(uri, type);
                    if (item != null) items.put(item);
                } catch (Exception ignored) { }
            }
            JSObject ret = new JSObject();
            ret.put("items", items);
            call.resolve(ret);
        });
    }

    private JSObject importOne(Uri uri, String type) throws Exception {
        Activity activity = getActivity();
        String name = queryName(uri);
        String mime = activity.getContentResolver().getType(uri);
        String ext = "";
        if (name != null && name.contains(".")) {
            ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase();
        }
        if (ext.isEmpty() && mime != null) {
            String e = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
            if (e != null) ext = e;
        }
        if (ext.isEmpty()) ext = "video".equals(type) ? "mp4" : "mp3";

        String id = UUID.randomUUID().toString();
        File dir = new File(activity.getFilesDir(), "media");
        if (!dir.exists()) dir.mkdirs();
        File dest = new File(dir, id + "." + ext);
        try (InputStream in = activity.getContentResolver().openInputStream(uri);
             OutputStream out = new FileOutputStream(dest)) {
            if (in == null) return null;
            byte[] buf = new byte[128 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        }

        String base = name != null ? name.replaceFirst("\\.[^.]+$", "") : "Unknown";
        String title = base, artist = "", album = "";
        double duration = 0;
        String artPath = "";
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            mmr.setDataSource(dest.getAbsolutePath());
            String t = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE);
            String ar = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST);
            String al = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM);
            String du = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            if (t != null && !t.trim().isEmpty()) title = t.trim();
            if (ar != null) artist = ar.trim();
            if (al != null) album = al.trim();
            if (du != null) duration = Long.parseLong(du) / 1000.0;
            artPath = saveArt(mmr, id, "video".equals(type));
        } catch (Exception ignored) {
        } finally {
            try { mmr.release(); } catch (Exception ignored) { }
        }

        JSObject item = new JSObject();
        item.put("id", id);
        item.put("kind", type);
        item.put("name", name != null ? name : base);
        item.put("title", title);
        item.put("artist", artist);
        item.put("album", album);
        item.put("duration", duration);
        item.put("path", dest.getAbsolutePath());
        item.put("artPath", artPath);
        item.put("size", dest.length());
        item.put("source", "import");
        return item;
    }

    private String queryName(Uri uri) {
        try (Cursor c = getContext().getContentResolver()
                .query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) return c.getString(i);
            }
        } catch (Exception ignored) { }
        return null;
    }

    private long querySize(Uri uri) {
        try (Cursor c = getContext().getContentResolver()
                .query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.SIZE);
                if (i >= 0 && !c.isNull(i)) return c.getLong(i);
            }
        } catch (Exception ignored) { }
        return 0;
    }

    @PluginMethod
    public void deleteMedia(PluginCall call) {
        String path = call.getString("path", "");
        String artPath = call.getString("artPath", "");
        io.execute(() -> {
            // only ever delete copies inside app storage, never device files
            String filesRoot = getContext().getFilesDir().getAbsolutePath();
            try {
                if (path != null && path.startsWith(filesRoot)) new File(path).delete();
            } catch (Exception ignored) { }
            try {
                if (artPath != null && artPath.startsWith(filesRoot)
                        && !artPath.contains("album-") && !artPath.contains("vthumb-")) {
                    new File(artPath).delete();
                }
            } catch (Exception ignored) { }
        });
        call.resolve();
    }

    // ---------- playback ----------
    private void send(String action) {
        Intent i = new Intent(action);
        PlaybackService.send(getContext(), i);
    }

    @PluginMethod
    public void setQueue(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_SET_QUEUE);
        JSArray tracks = call.getArray("tracks");
        i.putExtra("queueJson", tracks != null ? tracks.toString() : "[]");
        i.putExtra("index", call.getInt("index", 0));
        i.putExtra("autoplay", Boolean.TRUE.equals(call.getBoolean("autoplay", true)));
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod public void toggle(PluginCall call) { send(PlaybackService.ACTION_TOGGLE); call.resolve(); }
    @PluginMethod public void play(PluginCall call) { send(PlaybackService.ACTION_PLAY); call.resolve(); }
    @PluginMethod public void pause(PluginCall call) { send(PlaybackService.ACTION_PAUSE); call.resolve(); }
    @PluginMethod public void next(PluginCall call) { send(PlaybackService.ACTION_NEXT); call.resolve(); }
    @PluginMethod public void prev(PluginCall call) { send(PlaybackService.ACTION_PREV); call.resolve(); }
    @PluginMethod public void stopPlayback(PluginCall call) { send(PlaybackService.ACTION_STOP); call.resolve(); }

    @PluginMethod
    public void seek(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_SEEK);
        Double pos = call.getDouble("position", 0.0);
        i.putExtra("position", (long) ((pos != null ? pos : 0) * 1000));
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void setRate(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_RATE);
        Double r = call.getDouble("rate", 1.0);
        i.putExtra("rate", (float) (r != null ? r : 1.0));
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_VOLUME);
        Double v = call.getDouble("volume", 0.9);
        i.putExtra("volume", (float) (v != null ? v : 0.9));
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void setShuffle(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_SHUFFLE);
        i.putExtra("shuffle", Boolean.TRUE.equals(call.getBoolean("shuffle", false)));
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void setRepeat(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_REPEAT);
        i.putExtra("repeat", call.getInt("repeat", 0));
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void setEq(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_EQ);
        JSArray gains = call.getArray("gains");
        i.putExtra("gainsJson", gains != null ? gains.toString() : "[]");
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void setVirtualizer(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_VIRTUALIZER);
        Boolean on = call.getBoolean("on", false);
        Double strength = call.getDouble("strength", 0.4);
        i.putExtra("on", on != null && on);
        i.putExtra("strength", (float) (strength != null ? strength : 0.4));
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void setCrossfade(PluginCall call) {
        Intent i = new Intent(PlaybackService.ACTION_CROSSFADE);
        Double sec = call.getDouble("seconds", 0.0);
        i.putExtra("seconds", (float) (sec != null ? sec : 0));
        PlaybackService.send(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void getState(PluginCall call) {
        try {
            call.resolve(JSObject.fromJSONObject(new JSONObject(PlaybackService.lastStateJson)));
        } catch (Exception e) {
            call.resolve(new JSObject());
        }
    }

    /** Rotate the video screen to match the video; "auto" gives control back to the sensor. */
    @PluginMethod
    public void setOrientation(PluginCall call) {
        final String mode = call.getString("mode", "auto");
        final Activity activity = getActivity();
        if (activity == null) { call.resolve(); return; }
        activity.runOnUiThread(() -> {
            if ("landscape".equals(mode)) {
                activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            } else if ("portrait".equals(mode)) {
                activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT);
            } else {
                activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            }
        });
        call.resolve();
    }
}
