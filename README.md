# Subaru Music ☾ سوبارو ميوزك

A big offline music + video player for Android (Capacitor), in Ahmad's
violet/red glassmorphism style.

## Features
- **Device music, fully offline** — import songs with the system file picker;
  they are copied into app storage with title/artist/album/cover art extracted.
  Search, sort (title/artist/recent/most-played), favourites, playlists,
  recently played, play counts.
- **Now playing** — cover with spinning vinyl, waveform visualizer, seek,
  shuffle, repeat off/all/one, queue, playback speed, sleep timer,
  5-band equalizer with presets (Flat/Bass/Vocal/Anime/Treble/Night).
- **Background playback + media notification** — native foreground service
  with MediaSession: music keeps playing with the app closed/screen off, and
  the notification shows cover/title/artist with prev/play-pause/next.
- **Home-screen widget** — cover, title, artist, prev/play-pause/next wired
  to the playback service.
- **Synced lyrics** — the 🎤 button searches LRCLIB online for synced (LRC)
  lyrics and highlights lines karaoke-style; lyrics are cached for offline
  use and can be pasted/edited manually. This is the only online feature.
- **Video section** — import videos, thumbnail grid, player with
  seek/speed/fullscreen/resume, and subtitle-file support (.srt/.vtt) with
  size/colour/background styling and language label.
- **5 designs/themes** — Violet Moon (default), Crimson, Midnight Blue,
  Sakura, Emerald. Arabic/English UI with RTL.

## Build
GitHub Actions generates the Android project with Capacitor, injects the
native code from `native/android/` (playback service, widget, plugin),
applies icon/splash from `assets/*.b64`, and publishes `app-debug.apk`
(debug-signed) as a release. App id: `com.reosuors.subarumusic`.

Note: songs come from files on the phone (import), not a streaming catalog.
Subtitles come from subtitle files you import per video.
