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
applies icon/splash from `assets/*.b64`, then builds a review-only debug APK
as a workflow artifact. The workflow does not publish a release. App id:
`com.reosuors.subarumusic`.

### Updating and releasing

- Installed v1.1.0 APKs do not contain an update checker. Share the official
  GitHub release manually once a compatible upgrade is published. A new install
  of this build can check for later stable releases on launch or from Settings.
  The check sends no library data and does not install anything automatically.
- This revision uses Android `versionCode 2` and `versionName 1.2.0`. Increase
  the code for later public APKs and keep the version in `package.json` and the
  web `app-version` metadata in sync. Tag a stable release `vX.Y.Z` and upload
  `Subaru-Music.apk` there to make it eligible for the in-app notice.
- Before publishing, check the signing certificate against the previous APK
  and test installation **over** that APK on a spare device with a sample
  library. A new CI debug key is not a replacement for the previous signing
  key; incompatible signing prevents an in-place update, and uninstalling
  can delete imports and settings. Never tell users to uninstall as an update
  step unless they have a tested backup/migration path.

### Verify locally

Run `npm test`. For a browser smoke test, serve `www/` and import a local audio
track, video, and `.srt` subtitle. On a test phone, also check the launcher
widget at its smallest/largest sizes, play/pause/skip with the app backgrounded,
then grant overlay permission and verify drag, rotation, close, and return to app.

Note: songs come from files on the phone (import), not a streaming catalog.
Subtitles come from subtitle files you import per video.
