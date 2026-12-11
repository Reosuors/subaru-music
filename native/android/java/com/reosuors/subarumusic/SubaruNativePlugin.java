package com.reosuors.subarumusic;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Bridge between the web UI and Android:
 *  - pickMedia: system file picker, copies chosen songs/videos into app
 *    storage and extracts metadata + cover art / video thumbnail.
 *  - playback commands forwarded to PlaybackService (foreground service +
 *    media notification + widget); state events pushed back to JS.
 */
@CapacitorPlugin(name = "SubaruNative")
public class SubaruNativePlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override
    public void load() {
        PlaybackService.listener = json -> {
            try {
                notifyListeners("state", JSObject.fromJSONObject(new JSONObject(json)));
            } catch (Exception ignored) { }
        };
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

    // ---------- media import ----------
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
            File artDir = new File(activity.getFilesDir(), "art");
            if (!artDir.exists()) artDir.mkdirs();
            if ("video".equals(type)) {
                Bitmap frame = mmr.getFrameAtTime(1000000,
                        MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                if (frame != null) {
                    File f = new File(artDir, id + ".jpg");
                    try (FileOutputStream fos = new FileOutputStream(f)) {
                        frame.compress(Bitmap.CompressFormat.JPEG, 82, fos);
                    }
                    artPath = f.getAbsolutePath();
                    frame.recycle();
                }
            } else {
                byte[] pic = mmr.getEmbeddedPicture();
                if (pic != null && pic.length > 0) {
                    File f = new File(artDir, id + ".jpg");
                    try (FileOutputStream fos = new FileOutputStream(f)) {
                        fos.write(pic);
                    }
                    artPath = f.getAbsolutePath();
                }
            }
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
        return item;
    }

    private String queryName(Uri uri) {
        try (Cursor c = getActivity().getContentResolver()
                .query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) return c.getString(i);
            }
        } catch (Exception ignored) { }
        return null;
    }

    @PluginMethod
    public void deleteMedia(PluginCall call) {
        String path = call.getString("path", "");
        String artPath = call.getString("artPath", "");
        io.execute(() -> {
            try { if (path != null && !path.isEmpty()) new File(path).delete(); }
            catch (Exception ignored) { }
            try { if (artPath != null && !artPath.isEmpty()) new File(artPath).delete(); }
            catch (Exception ignored) { }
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
    public void getState(PluginCall call) {
        try {
            call.resolve(JSObject.fromJSONObject(new JSONObject(PlaybackService.lastStateJson)));
        } catch (Exception e) {
            call.resolve(new JSObject());
        }
    }
}
