# Subaru Music ☾ سوبارو ميوزك

A big offline music + video player for Android (Capacitor), in Ahmad's
violet/red glassmorphism style.

## Features
- **Home suggestions** — Subaru-art header, library tiles (Songs / Albums /
  Artists / Playlists with real counts), For-you suggestions, Recently /
  Most Played / Favourites. Tapping a song opens the full player; a
  mini-player stays above the nav in every other section.
- **Shuffle play** — one-tap random play from Home/Library/any playlist;
  keeps picking random songs continuously, no immediate repeats.
- **Scan device** — MediaStore scan finds every audio/video file on the
  phone (played in place via content URIs); also appears in Android's
  "Open with" sheet for audio/video files. Import via file picker still works.
- **Floating lyrics** — synced lyrics float over other apps while you
  listen anywhere (draggable overlay, needs draw-over-apps permission).
- **Now playing** — cover with spinning vinyl, waveform visualizer, seek,
  shuffle, repeat off/all/one, queue, playback speed, sleep timer,
  5-band equalizer with presets (Flat/Bass/Vocal/Anime/Treble/Night).
- **Background playback + media notification** — native foreground service
  with MediaSession: music keeps playing with the app closed/screen off, and
  the notification shows cover/title/artist with prev/play-pause/next.
- **Home-screen widget** — now-playing-card style: big cover, title/artist,
  progress bar, prev/play-pause/next wired to the playback service.
- **Synced lyrics** — the 🎤 button searches LRCLIB online for synced (LRC)
  lyrics and highlights lines karaoke-style; lyrics are cached for offline
  use and can be pasted/edited manually. This is the only online feature.
- **Video section** — scan/import videos, glass thumbnail cards with
  duration + resume bar, redesigned player (auto-hiding glass controls,
  double-tap ±10s, speed/fullscreen/resume), subtitle-file support
  (.srt/.vtt) with size/colour/background styling and language label.
- **Richer settings** — crossfade between songs, default speed, lyrics
  text size, start screen, scan-on-launch, clear lyrics cache, library
  stats. Official crown emblem icon/splash.
- **5 designs/themes** — Violet Moon (default), Crimson, Midnight Blue,
  Sakura, Emerald. Arabic/English UI with RTL.

## Build
GitHub Actions generates the Android project with Capacitor, injects the
native code from `native/android/` (playback service, widget, plugin),
applies icon/splash from `assets/*.b64`, and publishes `app-debug.apk`
(debug-signed) as a release. App id: `com.reosuors.subarumusic`.

Note: songs come from files on the phone (import), not a streaming catalog.
Subtitles come from subtitle files you import per video.
