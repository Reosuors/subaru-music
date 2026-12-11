/* Subaru Music — offline music + video player.
   Native (Android APK): SubaruNative plugin -> foreground PlaybackService
   (background playback, media notification, widget).
   Web fallback: HTMLAudio + IndexedDB blobs + WebAudio EQ/visualizer. */
'use strict';
const $ = id => document.getElementById(id);
const Cap = window.Capacitor || null;
const Native = Cap && Cap.Plugins && Cap.Plugins.SubaruNative ? Cap.Plugins.SubaruNative : null;
const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Native);
const fileSrc = p => (Cap && Cap.convertFileSrc) ? Cap.convertFileSrc(p) : p;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------------- i18n ---------------- */
const I18N = {
  en: { lyrics:'Lyrics', queue:'Queue', equalizer:'Equalizer', sleep:'Sleep', upNext:'Up Next',
    library:'Library', importMusic:'Import music', sortTitle:'Title', sortArtist:'Artist',
    sortRecent:'Recent', sortPlays:'Most played', favourites:'Favourites', playlists:'Playlists',
    newPlaylist:'New playlist', recentlyPlayed:'Recently played', videos:'Videos',
    importVideo:'Import video', settings:'Settings', theme:'Design / Theme', language:'Language',
    sleepTimer:'Sleep timer', home:'Home', fetchLyrics:'Search online', editLyrics:'Paste / edit',
    save:'Save', importSubs:'Subtitle file (.srt/.vtt)', subSize:'Size', subColor:'Colour',
    subBg:'Background', subLang:'Language',
    emptyLib:'No songs yet. Import music from your phone — it stays offline inside the app.',
    emptyVideo:'No videos yet. Import videos from your phone and watch offline, with subtitle files if you have them.',
    aboutText:'Offline music & video player. Your songs live on your phone; only the lyrics search uses the internet, and lyrics are cached for offline use.',
    subHint:'Subtitles come from a subtitle file you import for this video — the app styles and syncs them.',
    searchPh:'Search songs, artists…', unknownArtist:'Unknown artist', songs:'songs',
    imported:'Imported', noLyrics:'No lyrics yet — search online or paste them.',
    searching:'Searching LRCLIB…', lyricsNotFound:'Lyrics not found online. You can paste them manually.',
    lyricsSaved:'Lyrics saved for offline use', play:'Play', addToPlaylist:'Add to playlist',
    delete:'Delete', rename:'Rename', playAll:'Play all', cancel:'Cancel', create:'Create',
    playlistName:'Playlist name', nowPlaying:'Now playing', sleepOff:'Off', minutes:'min',
    endOfTrack:'End of track', removed:'Removed', added:'Added', favOn:'Added to favourites',
    favOff:'Removed from favourites', subImported:'Subtitles imported', choosePlaylist:'Choose playlist',
    shufflePlay:'Shuffle play', shufflePlaySub:'Random songs from your whole library',
    scanDevice:'Scan device', scanning:'Scanning your phone…',
    scanAdded:'found on device', scanDenied:'Permission denied — allow media access to scan',
    scanNone:'No new songs found', scanOfferTitle:'Find your songs',
    scanOfferBody:'Scan your phone and add every song on it to your library?',
    scanNow:'Scan now', later:'Later', floatingLyrics:'Floating lyrics',
    floatingNeedPerm:'Allow "draw over other apps", then tap Floating lyrics again',
    floatingOn:'Floating lyrics on — they will float over other apps',
    floatingOff:'Floating lyrics off', yourLibrary:'Your Library', seeAll:'See All',
    songsTile:'Songs', albums:'Albums', artists:'Artists', forYou:'For you',
    mostPlayed:'Most Played', emptyHome:'Your library is empty. Scan your phone to find every song on it.',
    crossfade:'Crossfade between songs', defaultSpeed:'Default playback speed',
    lyricsSize:'Lyrics text size', startScreen:'Start screen',
    libraryTools:'Library', scanOnLaunch:'Scan on launch',
    clearLyricsCache:'Clear lyrics cache', lyricsCleared:'Lyrics cache cleared',
    off:'Off', seconds:'s', preparingVideo:'Preparing video…',
    removedFromLib:'Removed from library (file kept on phone)' },
  ar: { lyrics:'الكلمات', queue:'قائمة التشغيل', equalizer:'الإيكولايزر', sleep:'النوم', upNext:'التالي',
    library:'المكتبة', importMusic:'استيراد موسيقى', sortTitle:'العنوان', sortArtist:'الفنان',
    sortRecent:'الأحدث', sortPlays:'الأكثر تشغيلاً', favourites:'المفضلة', playlists:'قوائم التشغيل',
    newPlaylist:'قائمة جديدة', recentlyPlayed:'شُغّلت مؤخراً', videos:'الفيديوهات',
    importVideo:'استيراد فيديو', settings:'الإعدادات', theme:'التصميم / الثيم', language:'اللغة',
    sleepTimer:'مؤقّت النوم', home:'الرئيسية', fetchLyrics:'بحث بالنت', editLyrics:'لصق / تعديل',
    save:'حفظ', importSubs:'ملف ترجمة (.srt/.vtt)', subSize:'الحجم', subColor:'اللون',
    subBg:'الخلفية', subLang:'اللغة',
    emptyLib:'ما في أغاني بعد. استورد موسيقى من موبايلك — تبقى أوفلاين داخل التطبيق.',
    emptyVideo:'ما في فيديوهات بعد. استورد فيديوهات من موبايلك وشاهدها أوفلاين، مع ملفات ترجمة إذا عندك.',
    aboutText:'مشغل موسيقى وفيديو أوفلاين. أغانيك على موبايلك؛ بس بحث الكلمات يستخدم النت، والكلمات تنحفظ للاستخدام بدون نت.',
    subHint:'الترجمة تجي من ملف ترجمة تستورده لهذا الفيديو — التطبيق ينسّقها ويزامنها.',
    searchPh:'ابحث عن أغنية أو فنان…', unknownArtist:'فنان غير معروف', songs:'أغنية',
    imported:'تم الاستيراد', noLyrics:'ما في كلمات بعد — ابحث بالنت أو الصقها.',
    searching:'جارٍ البحث في LRCLIB…', lyricsNotFound:'ما لقينا الكلمات بالنت. تقدر تلصقها يدوياً.',
    lyricsSaved:'انحفظت الكلمات للاستخدام أوفلاين', play:'تشغيل', addToPlaylist:'إضافة لقائمة',
    delete:'حذف', rename:'إعادة تسمية', playAll:'تشغيل الكل', cancel:'إلغاء', create:'إنشاء',
    playlistName:'اسم القائمة', nowPlaying:'يُشغَّل الآن', sleepOff:'إيقاف', minutes:'دقيقة',
    endOfTrack:'نهاية الأغنية', removed:'انحذف', added:'انضاف', favOn:'انضافت للمفضلة',
    favOff:'انشالت من المفضلة', subImported:'انستوردت الترجمة', choosePlaylist:'اختر قائمة',
    shufflePlay:'تشغيل عشوائي', shufflePlaySub:'أغاني عشوائية من مكتبتك كلها',
    scanDevice:'فحص الجهاز', scanning:'جارٍ فحص موبايلك…',
    scanAdded:'انوجدت بالجهاز', scanDenied:'انرفض الإذن — اسمح بالوصول للميديا عشان الفحص',
    scanNone:'ما في أغاني جديدة', scanOfferTitle:'نلاقي أغانيك؟',
    scanOfferBody:'نفحص موبايلك ونضيف كل الأغاني اللي فيه لمكتبتك؟',
    scanNow:'افحص هلأ', later:'بعدين', floatingLyrics:'كلمات عائمة',
    floatingNeedPerm:'اسمح بـ"العرض فوق التطبيقات" وبعدين اضغط الكلمات العائمة مرة ثانية',
    floatingOn:'الكلمات العائمة شغالة — رح تطفو فوق باقي التطبيقات',
    floatingOff:'انطفت الكلمات العائمة', yourLibrary:'مكتبتك', seeAll:'الكل',
    songsTile:'أغاني', albums:'ألبومات', artists:'فنانين', forYou:'اقتراحات لك',
    mostPlayed:'الأكثر تشغيلاً', emptyHome:'مكتبتك فاضية. افحص موبايلك عشان نلاقي كل أغانيك.',
    crossfade:'مزج بين الأغاني', defaultSpeed:'سرعة التشغيل الافتراضية',
    lyricsSize:'حجم خط الكلمات', startScreen:'شاشة البداية',
    libraryTools:'المكتبة', scanOnLaunch:'فحص عند الفتح',
    clearLyricsCache:'مسح كاش الكلمات', lyricsCleared:'انمسح كاش الكلمات',
    off:'إيقاف', seconds:'ث', preparingVideo:'جارٍ تجهيز الفيديو…',
    removedFromLib:'انشالت من المكتبة (الملف ضل بالموبايل)' }
};
let lang = 'en';
const t = k => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  $('search').placeholder = t('searchPh');
  document.querySelectorAll('.langChip').forEach(c => c.classList.toggle('on', c.dataset.lang === lang));
}

/* ---------------- state ---------------- */
const LS_KEY = 'subaruMusic.v1';
let S = {
  tracks: [], videos: [], playlists: [],
  settings: { theme: 'violet', lang: 'en', volume: 0.9, rate: 1,
              eqPreset: 'Flat', eqGains: [0, 0, 0, 0, 0],
              crossfade: 0, lyricsScale: 100, startScreen: 'home',
              scanOnLaunch: false, scanOffered: false, floatingLyrics: false },
  lyrics: {}, subs: {}, resume: {}, lastTrackId: ''
};
try {
  const raw = localStorage.getItem(LS_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    const defSettings = S.settings;
    S = Object.assign(S, parsed);
    S.settings = Object.assign(defSettings, parsed.settings || {});
  }
} catch (e) { /* fresh */ }
lang = S.settings.lang || 'en';
function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }
  catch (e) { toast('Storage full — cover art may not persist'); }
}
const trackById = id => S.tracks.find(x => x.id === id);
const videoById = id => S.videos.find(x => x.id === id);
function coverUrl(item) {
  if (!item) return '';
  if (item.artPath) return fileSrc(item.artPath);
  return item.coverDataUrl || '';
}

/* IndexedDB for web-fallback media blobs */
const idb = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (this.db) return res(this.db);
      const r = indexedDB.open('subaru-music', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('media');
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async put(id, blob) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('media', 'readwrite');
      tx.objectStore('media').put(blob, id);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  },
  async get(id) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const rq = db.transaction('media').objectStore('media').get(id);
      rq.onsuccess = () => res(rq.result || null);
      rq.onerror = () => rej(rq.error);
    });
  },
  async del(id) {
    const db = await this.open();
    return new Promise(res => {
      const tx = db.transaction('media', 'readwrite');
      tx.objectStore('media').delete(id);
      tx.oncomplete = res; tx.onerror = res;
    });
  }
};
const blobUrls = {};
async function mediaUrl(item) {
  if (item.localPath) return fileSrc(item.localPath);
  if (item.path && item.path.startsWith('content://')) return '';
  if (item.path) return fileSrc(item.path);
  if (blobUrls[item.id]) return blobUrls[item.id];
  const blob = await idb.get(item.id);
  if (!blob) return '';
  blobUrls[item.id] = URL.createObjectURL(blob);
  return blobUrls[item.id];
}

/* ---------------- playback engine ---------------- */
const audio = $('audioEl');
let queue = [];           // track ids
let qIndex = -1;
let playing = false;
let position = 0, duration = 0;
let shuffle = false, repeat = 0; // 0 off 1 all 2 one
let seeking = false;
let sleepAt = 0, sleepEndOfTrack = false;
let countedTrackId = '';
let nativeStamp = 0, nativePos = 0, nativeQueueSent = false, lastNativeTrackId = '';

const curTrack = () => trackById(queue[qIndex]);

/* WebAudio graph (web engine only) */
let actx = null, analyser = null, eqFilters = [];
function ensureWebAudio() {
  if (actx || isNative) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const src = actx.createMediaElementSource(audio);
    analyser = actx.createAnalyser();
    analyser.fftSize = 256;
    let node = src;
    [60, 230, 910, 3600, 14000].forEach((f, i) => {
      const b = actx.createBiquadFilter();
      b.type = i === 0 ? 'lowshelf' : (i === 4 ? 'highshelf' : 'peaking');
      b.frequency.value = f; b.Q.value = 1.0;
      b.gain.value = S.settings.eqGains[i] || 0;
      node.connect(b); node = b; eqFilters.push(b);
    });
    node.connect(analyser); analyser.connect(actx.destination);
  } catch (e) { /* plain audio still works */ }
}

async function playQueue(ids, index, autoplay = true) {
  queue = ids.filter(id => trackById(id));
  if (!queue.length) return;
  qIndex = Math.max(0, Math.min(index, queue.length - 1));
  countedTrackId = '';
  if (isNative) {
    nativeQueueSent = true;
    await Native.requestNotifications().catch(() => {});
    await Native.setQueue({
      tracks: queue.map(id => { const x = trackById(id); return {
        id: x.id, title: x.title, artist: x.artist || '', album: x.album || '',
        path: x.path || '', artPath: x.artPath || '', duration: x.duration || 0 }; }),
      index: qIndex, autoplay
    });
    await Native.setShuffle({ shuffle });
    await Native.setRepeat({ repeat });
    await Native.setRate({ rate: S.settings.rate });
    await Native.setVolume({ volume: S.settings.volume });
    await Native.setEq({ gains: S.settings.eqGains });
    await Native.setCrossfade({ seconds: S.settings.crossfade || 0 });
    pushLyricsCache();
  } else {
    await loadWebTrack(autoplay);
  }
  renderAll();
}
async function loadWebTrack(autoplay) {
  const tr = curTrack(); if (!tr) return;
  ensureWebAudio();
  if (actx && actx.state === 'suspended') actx.resume();
  audio.src = await mediaUrl(tr);
  audio.playbackRate = S.settings.rate;
  audio.volume = S.settings.volume;
  duration = tr.duration || 0; position = 0;
  if (autoplay) { try { await audio.play(); } catch (e) { /* gesture needed */ } }
  updateMediaSession();
}
function updateMediaSession() {
  const tr = curTrack(); if (!tr || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: tr.title, artist: tr.artist || '', album: tr.album || '',
      artwork: coverUrl(tr) ? [{ src: coverUrl(tr), sizes: '512x512' }] : []
    });
    navigator.mediaSession.setActionHandler('play', () => togglePlay());
    navigator.mediaSession.setActionHandler('pause', () => togglePlay());
    navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack(true));
    navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
  } catch (e) { /* optional */ }
}

async function togglePlay() {
  if (!curTrack()) {
    if (S.tracks.length) return playQueue(S.tracks.map(x => x.id), 0, true);
    toast(t('emptyLib')); return;
  }
  if (isNative) {
    if (!nativeQueueSent) return playQueue(queue.length ? queue : S.tracks.map(x => x.id),
                                           Math.max(0, qIndex), true);
    await Native.toggle();
  }
  else {
    ensureWebAudio();
    if (actx && actx.state === 'suspended') actx.resume();
    if (audio.paused) { try { await audio.play(); } catch (e) {} }
    else audio.pause();
  }
}
async function nextTrack(manual) {
  if (!queue.length) return;
  if (isNative) { await Native.next(); return; }
  let ni;
  if (shuffle && queue.length > 1) {
    do { ni = Math.floor(Math.random() * queue.length); } while (ni === qIndex);
  } else {
    ni = qIndex + 1;
    if (ni >= queue.length) {
      if (repeat === 1 || manual) ni = 0;
      else { audio.pause(); audio.currentTime = 0; return; }
    }
  }
  qIndex = ni; countedTrackId = '';
  await loadWebTrack(true); renderAll();
}
async function prevTrack() {
  if (!queue.length) return;
  if (isNative) { await Native.prev(); return; }
  if (audio.currentTime > 4) { audio.currentTime = 0; return; }
  qIndex = (qIndex - 1 + queue.length) % queue.length;
  countedTrackId = '';
  await loadWebTrack(true); renderAll();
}
async function seekTo(sec) {
  position = sec;
  if (isNative) await Native.seek({ position: sec });
  else audio.currentTime = sec;
  renderProgress();
}
function onTrackStarted(tr) {
  if (!tr || countedTrackId === tr.id) return;
  countedTrackId = tr.id;
  tr.plays = (tr.plays || 0) + 1;
  tr.lastPlayed = Date.now();
  S.lastTrackId = tr.id;
  save(); renderLists();
  computePeaks(tr);
}

/* native state events */
if (isNative) {
  Native.addListener('state', st => {
    const wasPlaying = playing;
    playing = !!st.playing;
    if (typeof st.index === 'number' && st.index >= 0) qIndex = st.index;
    nativePos = st.position || 0; nativeStamp = performance.now();
    position = nativePos;
    duration = st.duration || (curTrack() ? curTrack().duration : 0) || 0;
    if (typeof st.shuffle === 'boolean') shuffle = st.shuffle;
    if (typeof st.repeat === 'number') repeat = st.repeat;
    if (playing && curTrack()) onTrackStarted(curTrack());
    if (sleepEndOfTrack && lastNativeTrackId && st.trackId &&
        st.trackId !== lastNativeTrackId) {
      sleepEndOfTrack = false;
      Native.pause().catch(() => {});
      toast('🌙 ' + t('sleep'));
    }
    if (st.trackId) { lastNativeTrackId = st.trackId; nativeQueueSent = true; }
    if (typeof st.overlay === 'boolean' &&
        S.settings.floatingLyrics !== st.overlay) {
      S.settings.floatingLyrics = st.overlay; save();
    }
    renderNowPlaying(); renderProgress();
    if (st.trackId !== renderLists._lastTrack || wasPlaying !== playing) {
      renderLists._lastTrack = st.trackId;
      renderLists();
    }
    updateLyricsHighlight();
  });
} else {
  audio.addEventListener('play', () => { playing = true; onTrackStarted(curTrack()); renderNowPlaying(); renderLists(); });
  audio.addEventListener('pause', () => { playing = false; renderNowPlaying(); renderLists(); });
  audio.addEventListener('timeupdate', () => {
    position = audio.currentTime;
    if (audio.duration && isFinite(audio.duration)) duration = audio.duration;
    renderProgress(); updateLyricsHighlight();
  });
  audio.addEventListener('loadedmetadata', () => {
    if (isFinite(audio.duration)) {
      duration = audio.duration;
      const tr = curTrack();
      if (tr && !tr.duration) { tr.duration = duration; save(); }
    }
    renderProgress();
  });
  audio.addEventListener('ended', () => {
    if (sleepEndOfTrack) { sleepEndOfTrack = false; playing = false; renderNowPlaying(); return; }
    if (repeat === 2) { audio.currentTime = 0; audio.play(); }
    else nextTrack(false);
  });
}

/* ---------------- waveform visualizer ---------------- */
const viz = $('viz'), vctx = viz.getContext('2d');
let peaks = null, peaksTrackId = '';
async function computePeaks(tr) {
  if (!tr || peaksTrackId === tr.id) return;
  peaksTrackId = tr.id; peaks = null;
  if (tr.size && tr.size > 45 * 1024 * 1024) return;
  if (tr.path && tr.path.startsWith('content://') && !tr.localPath) return;
  try {
    const url = await mediaUrl(tr);
    if (!url) return;
    const buf = await (await fetch(url)).arrayBuffer();
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = actx || new AC();
    const decoded = await ctx.decodeAudioData(buf);
    const ch = decoded.getChannelData(0);
    const N = 240, block = Math.floor(ch.length / N);
    peaks = [];
    for (let i = 0; i < N; i++) {
      let max = 0;
      for (let j = 0; j < block; j += 97) {
        const v = Math.abs(ch[i * block + j] || 0);
        if (v > max) max = v;
      }
      peaks.push(max);
    }
  } catch (e) { peaks = null; }
}
let vizPhase = 0;
function drawViz() {
  requestAnimationFrame(drawViz);
  const W = viz.width, H = viz.height;
  vctx.clearRect(0, 0, W, H);
  const bars = 56, bw = W / bars;
  const grad = vctx.createLinearGradient(0, H, 0, 0);
  const cs = getComputedStyle(document.documentElement);
  grad.addColorStop(0, cs.getPropertyValue('--accent').trim() || '#8B5CF6');
  grad.addColorStop(1, cs.getPropertyValue('--red').trim() || '#ff2e4d');
  vctx.fillStyle = grad;
  let data = null;
  if (analyser && playing && !isNative) {
    data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
  }
  vizPhase += playing ? 0.14 : 0.02;
  const prog = duration > 0 ? position / duration : 0;
  for (let i = 0; i < bars; i++) {
    let v;
    if (data) v = data[Math.floor(i / bars * data.length * 0.72)] / 255;
    else if (peaks) {
      const idx = Math.floor((prog * 0.85 + i / bars * 0.15) * peaks.length) % peaks.length;
      v = playing ? Math.min(1, peaks[idx] * (0.75 + 0.35 * Math.sin(vizPhase + i))) : peaks[idx] * 0.5;
    } else {
      v = playing ? 0.25 + 0.55 * Math.abs(Math.sin(vizPhase + i * 0.55)) * Math.abs(Math.sin(i * 1.7))
                  : 0.08;
    }
    const h = Math.max(3, v * (H - 8));
    const x = i * bw + bw * 0.22, w = bw * 0.56;
    vctx.globalAlpha = (i / bars) <= prog + 0.02 ? 1 : 0.45;
    vctx.beginPath();
    if (vctx.roundRect) vctx.roundRect(x, H - h, w, h, 3); else vctx.rect(x, H - h, w, h);
    vctx.fill();
  }
  vctx.globalAlpha = 1;
  /* sleep timer + native position interpolation */
  if (isNative && playing && !seeking) {
    position = nativePos + (performance.now() - nativeStamp) / 1000;
    if (duration && position > duration) position = duration;
    renderProgress(); updateLyricsHighlight();
  }
  if (sleepAt && Date.now() >= sleepAt) {
    sleepAt = 0;
    if (playing) togglePlay();
    toast('🌙 ' + t('sleep'));
    renderSleep();
  }
}

/* ---------------- rendering ---------------- */
function trackRow(tr, opts = {}) {
  const isCur = curTrack() && curTrack().id === tr.id;
  const row = document.createElement('div');
  row.className = 'trackRow' + (isCur ? ' playing' : '');
  const cov = coverUrl(tr);
  row.innerHTML =
    (cov ? `<img src="${esc(cov)}" alt="">` : `<div class="thumbFallback">☾</div>`) +
    `<div class="trackInfo"><div class="trackTitle">${esc(tr.title)}</div>` +
    `<div class="trackArtist">${esc(tr.artist || t('unknownArtist'))}</div></div>` +
    (isCur && playing ? `<div class="miniEq"><i></i><i></i><i></i><i></i></div>` : '') +
    `<span class="trackDur">${fmt(tr.duration)}</span>` +
    `<button class="rowBtn ${tr.fav ? 'fav' : ''}" data-act="fav">${tr.fav ? '♥' : '♡'}</button>` +
    `<button class="rowBtn" data-act="menu">⋮</button>`;
  row.addEventListener('click', e => {
    const act = e.target.dataset && e.target.dataset.act;
    if (act === 'fav') { toggleFav(tr); return; }
    if (act === 'menu') { trackMenu(tr); return; }
    if (opts.onTap) opts.onTap(tr);
    else {
      playQueue(opts.queueIds || S.tracks.map(x => x.id),
                (opts.queueIds || S.tracks.map(x => x.id)).indexOf(tr.id), true);
      openPlayer();
    }
  });
  return row;
}
function toggleFav(tr) {
  tr.fav = !tr.fav; save(); renderAll();
  toast(tr.fav ? '♥ ' + t('favOn') : t('favOff'));
  if (curTrack() && curTrack().id === tr.id) renderNowPlaying();
}
function renderNowPlaying() {
  const tr = curTrack() || trackById(S.lastTrackId);
  $('npTitle').textContent = tr ? tr.title : 'Subaru Music';
  $('npArtist').textContent = tr ? (tr.artist || t('unknownArtist')) : '☾';
  const cov = tr ? coverUrl(tr) : '';
  $('npCover').style.display = cov ? 'block' : 'none';
  if (cov) $('npCover').src = cov;
  $('npCoverFallback').style.display = cov ? 'none' : 'flex';
  $('vinyl').classList.toggle('spin', playing);
  $('playIcon').textContent = playing ? '⏸' : '▶';
  $('favBtn').textContent = tr && tr.fav ? '♥' : '♡';
  $('favBtn').classList.toggle('on', !!(tr && tr.fav));
  $('shuffleBtn').classList.toggle('on', shuffle);
  $('repeatBtn').classList.toggle('on', repeat > 0);
  $('repeatBtn').textContent = repeat === 2 ? '↻¹' : '↻';
  $('speedBtn').textContent = S.settings.rate.toFixed(2).replace(/0$/, '') + '×';
  $('floatLyricsBtn').classList.toggle('on', !!S.settings.floatingLyrics);
  /* mini player */
  const showMini = !!tr && $('playerSheet').classList.contains('hidden');
  $('miniPlayer').classList.toggle('hidden', !showMini);
  if (tr) {
    $('miniTitle').textContent = tr.title;
    $('miniArtist').textContent = tr.artist || t('unknownArtist');
    const mcov = coverUrl(tr);
    $('miniCover').style.display = mcov ? 'block' : 'none';
    if (mcov) $('miniCover').src = mcov;
    $('miniCoverFb').style.display = mcov ? 'none' : 'flex';
    $('miniPlay').textContent = playing ? '⏸' : '▶';
  }
}
function renderProgress() {
  if (!seeking) $('seek').value = duration > 0 ? Math.round(position / duration * 1000) : 0;
  $('tCur').textContent = fmt(position);
  $('tDur').textContent = fmt(duration);
  $('miniProgressFill').style.width =
    (duration > 0 ? Math.min(100, position / duration * 100) : 0) + '%';
}
let sortMode = 'title', searchQ = '';
let libFilter = null; // {type:'album'|'artist', value}
function visibleTracks() {
  let list = S.tracks.slice();
  if (libFilter) {
    list = list.filter(x => (x[libFilter.type] || '') === libFilter.value);
  }
  if (sortMode === 'fav') list = list.filter(x => x.fav);
  if (searchQ) {
    const q = searchQ.toLowerCase();
    list = list.filter(x => (x.title + ' ' + (x.artist || '') + ' ' + (x.album || ''))
      .toLowerCase().includes(q));
  }
  const by = {
    title: (a, b) => a.title.localeCompare(b.title),
    artist: (a, b) => (a.artist || '').localeCompare(b.artist || '') || a.title.localeCompare(b.title),
    recent: (a, b) => (b.addedAt || 0) - (a.addedAt || 0),
    plays: (a, b) => (b.plays || 0) - (a.plays || 0),
    fav: (a, b) => a.title.localeCompare(b.title)
  };
  return list.sort(by[sortMode] || by.title);
}
function fillList(el, tracks, opts) {
  el.innerHTML = '';
  tracks.forEach(tr => el.appendChild(trackRow(tr, opts)));
}
function renderLists() {
  const vis = visibleTracks();
  fillList($('libList'), vis, { queueIds: vis.map(x => x.id) });
  $('libEmpty').classList.toggle('hidden', S.tracks.length > 0);
  const totalMin = Math.round(S.tracks.reduce((a, x) => a + (x.duration || 0), 0) / 60);
  $('libStats').textContent = S.tracks.length + ' ' + t('songs') + ' · ' + totalMin + ' ' + t('minutes');
  document.querySelectorAll('.sortChip').forEach(c =>
    c.classList.toggle('on', c.dataset.sort === sortMode));
  renderHome();
  const recent = S.tracks.filter(x => x.lastPlayed)
    .sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 8);
  fillList($('recentList'), recent, { queueIds: recent.map(x => x.id) });
  /* playlists */
  const pl = $('playlistList'); pl.innerHTML = '';
  S.playlists.forEach(p => {
    const row = document.createElement('button');
    row.className = 'playlistRow';
    row.innerHTML = `<span class="plIcon">♫</span><span class="trackInfo">` +
      `<span class="trackTitle">${esc(p.name)}</span><br>` +
      `<span class="trackArtist">${p.trackIds.length} ${t('songs')}</span></span><span>›</span>`;
    row.addEventListener('click', () => openPlaylist(p));
    pl.appendChild(row);
  });
  /* videos */
  const grid = $('videoGrid'); grid.innerHTML = '';
  S.videos.forEach(v => {
    const card = document.createElement('button');
    card.className = 'videoCard';
    const cov = coverUrl(v);
    const res = S.resume[v.id];
    const pct = res && v.duration ? Math.min(100, res / v.duration * 100) : 0;
    card.innerHTML =
      `<div class="videoThumbWrap">` +
      (cov ? `<img src="${esc(cov)}" alt="">` : `<div class="videoThumbFb">🎬</div>`) +
      `<div class="videoPlayBadge">▶</div>` +
      `<span class="videoDurBadge">${fmt(v.duration)}</span>` +
      (pct ? `<div class="videoResumeBar"><i style="width:${pct}%"></i></div>` : '') +
      `</div>` +
      `<div class="videoName">${esc(v.title)}</div>` +
      `<div class="videoMeta">${res ? '▶ ' + fmt(res) + ' / ' : ''}${fmt(v.duration)}</div>`;
    card.addEventListener('click', () => openVideo(v));
    grid.appendChild(card);
  });
  $('videoEmpty').classList.toggle('hidden', S.videos.length > 0);
}
function renderAll() { renderNowPlaying(); renderProgress(); renderLists(); }

/* ---------------- modal / toast ---------------- */
let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}
function modal(title, bodyHtml, actions) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = bodyHtml;
  const box = $('modalActions'); box.innerHTML = '';
  actions.forEach(a => {
    const b = document.createElement('button');
    b.className = 'chip' + (a.accent ? ' accent' : '');
    b.textContent = a.label;
    b.addEventListener('click', () => { if (!a.keep) closeModal(); if (a.fn) a.fn(); });
    box.appendChild(b);
  });
  $('modal').classList.remove('hidden');
}
function closeModal() { $('modal').classList.add('hidden'); }
$('modal').addEventListener('click', e => { if (e.target === $('modal')) closeModal(); });

function trackMenu(tr) {
  modal(tr.title, `<div>${esc(tr.artist || t('unknownArtist'))}${tr.album ? ' · ' + esc(tr.album) : ''}</div>`, [
    { label: '▶ ' + t('play'), accent: true, fn: () =>
        playQueue(S.tracks.map(x => x.id), S.tracks.indexOf(tr), true) },
    { label: '＋ ' + t('addToPlaylist'), fn: () => choosePlaylist(tr) },
    { label: (tr.fav ? '♥ ' : '♡ ') + t('favourites'), fn: () => toggleFav(tr) },
    { label: '🗑 ' + t('delete'), fn: () => deleteTrack(tr) },
    { label: t('cancel') }
  ]);
}
function choosePlaylist(tr) {
  if (!S.playlists.length) { createPlaylist(name => addToPlaylist(S.playlists[0], tr)); return; }
  modal(t('choosePlaylist'), '', S.playlists.map(p => ({
    label: p.name, fn: () => addToPlaylist(p, tr)
  })).concat([{ label: t('cancel') }]));
}
function addToPlaylist(p, tr) {
  if (!p.trackIds.includes(tr.id)) p.trackIds.push(tr.id);
  save(); renderLists(); toast('♫ ' + t('added') + ' · ' + p.name);
}
function createPlaylist(after) {
  modal(t('newPlaylist'),
    `<input type="text" id="plNameInput" placeholder="${esc(t('playlistName'))}">`, [
    { label: t('create'), accent: true, fn: () => {
        const name = ($('plNameInput').value || '').trim() || 'Playlist ' + (S.playlists.length + 1);
        S.playlists.push({ id: uid(), name, trackIds: [] });
        save(); renderLists();
        if (after) after(name);
      } },
    { label: t('cancel') }
  ]);
  setTimeout(() => { const i = $('plNameInput'); if (i) i.focus(); }, 60);
}
function openPlaylist(p) {
  const tracks = p.trackIds.map(trackById).filter(Boolean);
  modal(p.name, tracks.length
      ? tracks.map(x => `<div style="padding:4px 0">♫ ${esc(x.title)} — ${esc(x.artist || '')}</div>`).join('')
      : `<div>${t('emptyLib')}</div>`, [
    { label: '▶ ' + t('playAll'), accent: true, fn: () =>
        playQueue(p.trackIds.slice(), 0, true) },
    { label: '🔀 ' + t('shufflePlay'), fn: () => shufflePlay(p.trackIds.slice()) },
    { label: '✎ ' + t('rename'), fn: () => {
        modal(t('rename'), `<input type="text" id="plNameInput" value="${esc(p.name)}">`, [
          { label: t('save'), accent: true, fn: () => {
              p.name = ($('plNameInput').value || p.name).trim() || p.name;
              save(); renderLists(); } },
          { label: t('cancel') } ]);
      } },
    { label: '🗑 ' + t('delete'), fn: () => {
        S.playlists = S.playlists.filter(x => x.id !== p.id);
        save(); renderLists(); toast(t('removed')); } },
    { label: t('cancel') }
  ]);
}
async function deleteTrack(tr) {
  S.tracks = S.tracks.filter(x => x.id !== tr.id);
  S.playlists.forEach(p => p.trackIds = p.trackIds.filter(id => id !== tr.id));
  delete S.lyrics[tr.id];
  if (isNative && tr.path) Native.deleteMedia({ path: tr.path, artPath: tr.artPath || '' }).catch(() => {});
  if (!isNative) idb.del(tr.id);
  save(); renderAll();
  toast(tr.source === 'device' || tr.source === 'open'
    ? t('removedFromLib') : t('removed'));
}

/* ---------------- import ---------------- */
function downscaleCover(dataUrl) {
  return new Promise(res => {
    if (!dataUrl) return res('');
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const scale = Math.min(1, 512 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => res('');
    img.src = dataUrl;
  });
}
function probeDuration(url, isVideo) {
  return new Promise(res => {
    const el = document.createElement(isVideo ? 'video' : 'audio');
    el.preload = 'metadata';
    el.onloadedmetadata = () => res(isFinite(el.duration) ? el.duration : 0);
    el.onerror = () => res(0);
    el.src = url;
  });
}
async function importNative(type) {
  const ret = await Native.pickMedia({ type });
  const items = (ret && ret.items) || [];
  let added = 0;
  items.forEach(it => {
    const list = type === 'video' ? S.videos : S.tracks;
    if (list.some(x => x.name === it.name && x.size === it.size)) return;
    list.push({ id: it.id, kind: type, name: it.name, title: it.title,
      artist: it.artist || '', album: it.album || '', duration: it.duration || 0,
      path: it.path, artPath: it.artPath || '', size: it.size || 0,
      fav: false, plays: 0, addedAt: Date.now(), lastPlayed: 0 });
    added++;
  });
  save(); renderAll();
  if (added) toast('♫ ' + t('imported') + ' · ' + added);
}
async function importWebFiles(files, type) {
  let added = 0;
  for (const f of files) {
    const list = type === 'video' ? S.videos : S.tracks;
    if (list.some(x => x.name === f.name && x.size === f.size)) continue;
    const id = uid();
    await idb.put(id, f);
    const url = URL.createObjectURL(f);
    blobUrls[id] = url;
    let title = f.name.replace(/\.[^.]+$/, ''), artist = '', album = '', cover = '';
    if (type === 'audio') {
      try {
        const head = await f.slice(0, Math.min(f.size, 4 * 1024 * 1024)).arrayBuffer();
        const tags = window.SubaruID3.parseID3(head);
        if (tags.title) title = tags.title;
        artist = tags.artist || ''; album = tags.album || '';
        cover = await downscaleCover(tags.coverDataUrl);
        if (tags.embeddedLyrics) S.lyrics[id] = { plain: tags.embeddedLyrics, synced: '' };
      } catch (e) { /* filename fallback */ }
    }
    const duration = await probeDuration(url, type === 'video');
    let thumb = cover;
    if (type === 'video') thumb = await captureThumb(url);
    list.push({ id, kind: type, name: f.name, title, artist, album, duration,
      coverDataUrl: thumb, size: f.size, fav: false, plays: 0,
      addedAt: Date.now(), lastPlayed: 0 });
    added++;
  }
  save(); renderAll();
  if (added) toast('♫ ' + t('imported') + ' · ' + added);
}
function captureThumb(url) {
  return new Promise(res => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'metadata';
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); };
    v.onseeked = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 480; c.height = Math.round(480 * v.videoHeight / Math.max(1, v.videoWidth));
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.8));
      } catch (e) { res(''); }
    };
    v.onerror = () => res('');
    v.src = url;
  });
}
$('importMusicBtn').addEventListener('click', () =>
  isNative ? importNative('audio') : $('fileAudio').click());
$('importVideoBtn').addEventListener('click', () =>
  isNative ? importNative('video') : $('fileVideo').click());
$('fileAudio').addEventListener('change', e => { importWebFiles([...e.target.files], 'audio'); e.target.value = ''; });
$('fileVideo').addEventListener('change', e => { importWebFiles([...e.target.files], 'video'); e.target.value = ''; });

/* ---------------- lyrics (LRCLIB) ---------------- */
let lyricLines = [], lyricPlain = '', lyricTrackId = '';
function showLyrics() {
  const tr = curTrack();
  const body = $('lyricsBody');
  body.innerHTML = '';
  if (lyricLines.length) {
    lyricLines.forEach((l, i) => {
      const d = document.createElement('div');
      d.className = 'lyricLine'; d.id = 'lyr' + i;
      d.textContent = l.text || '♪';
      d.addEventListener('click', () => seekTo(l.time));
      body.appendChild(d);
    });
  } else if (lyricPlain) {
    lyricPlain.split('\n').forEach(line => {
      const d = document.createElement('div');
      d.className = 'lyricLine'; d.textContent = line || ' ';
      body.appendChild(d);
    });
  } else {
    body.innerHTML = `<div class="empty">${esc(t('noLyrics'))}</div>`;
  }
  $('lyricsStatus').textContent = tr ? tr.title + ' — ' + (tr.artist || '') : '';
  updateLyricsHighlight(true);
}
function loadCachedLyrics() {
  const tr = curTrack();
  lyricLines = []; lyricPlain = '';
  lyricTrackId = tr ? tr.id : '';
  if (tr && S.lyrics[tr.id]) {
    const c = S.lyrics[tr.id];
    if (c.synced) lyricLines = window.SubaruID3.parseLRC(c.synced);
    lyricPlain = c.plain || '';
  }
  showLyrics();
}
let activeLyric = -1;
function updateLyricsHighlight(force) {
  if ($('lyricsSheet').classList.contains('hidden') || !lyricLines.length) return;
  let idx = -1;
  for (let i = 0; i < lyricLines.length; i++) {
    if (lyricLines[i].time <= position + 0.15) idx = i; else break;
  }
  if (idx === activeLyric && !force) return;
  activeLyric = idx;
  document.querySelectorAll('.lyricLine').forEach((el, i) =>
    el.classList.toggle('active', i === idx));
  const el = $('lyr' + idx);
  if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
async function fetchLyrics() {
  const tr = curTrack(); if (!tr) return;
  $('lyricsStatus').textContent = t('searching');
  try {
    const q = new URLSearchParams({ track_name: tr.title, artist_name: tr.artist || '' });
    const res = await fetch('https://lrclib.net/api/search?' + q.toString());
    const data = await res.json();
    if (!Array.isArray(data) || !data.length) throw new Error('none');
    const best = data.slice().sort((a, b) =>
      Math.abs((a.duration || 0) - (tr.duration || 0)) -
      Math.abs((b.duration || 0) - (tr.duration || 0)))[0];
    S.lyrics[tr.id] = { synced: best.syncedLyrics || '', plain: best.plainLyrics || '' };
    save(); pushLyricsCache(); loadCachedLyrics();
    toast('🎤 ' + t('lyricsSaved'));
  } catch (e) {
    $('lyricsStatus').textContent = t('lyricsNotFound');
  }
}
$('lyricsBtn').addEventListener('click', () => {
  $('lyricsSheet').classList.remove('hidden');
  loadCachedLyrics();
  const tr = curTrack();
  if (tr && !S.lyrics[tr.id]) fetchLyrics();
});
$('lyricsClose').addEventListener('click', () => $('lyricsSheet').classList.add('hidden'));
$('lyricsFetchBtn').addEventListener('click', fetchLyrics);
$('lyricsEditBtn').addEventListener('click', () => {
  const tr = curTrack();
  const c = tr && S.lyrics[tr.id];
  $('lyricsText').value = c ? (c.synced || c.plain || '') : '';
  $('lyricsEdit').classList.toggle('hidden');
});
$('lyricsSaveBtn').addEventListener('click', () => {
  const tr = curTrack(); if (!tr) return;
  const text = $('lyricsText').value;
  const isLrc = /\[\d{1,3}:\d{2}/.test(text);
  S.lyrics[tr.id] = isLrc ? { synced: text, plain: '' } : { synced: '', plain: text };
  save(); pushLyricsCache(); $('lyricsEdit').classList.add('hidden');
  loadCachedLyrics(); toast('🎤 ' + t('lyricsSaved'));
});

/* ---------------- queue sheet ---------------- */
$('queueBtn').addEventListener('click', () => {
  const ids = queue.length ? queue : S.tracks.map(x => x.id);
  fillList($('queueList'), ids.map(trackById).filter(Boolean), { queueIds: ids });
  $('queueSheet').classList.remove('hidden');
});
$('queueClose').addEventListener('click', () => $('queueSheet').classList.add('hidden'));

/* ---------------- controls ---------------- */
$('playBtn').addEventListener('click', togglePlay);
$('nextBtn').addEventListener('click', () => nextTrack(true));
$('prevBtn').addEventListener('click', prevTrack);
$('shuffleBtn').addEventListener('click', async () => {
  shuffle = !shuffle;
  if (isNative) await Native.setShuffle({ shuffle });
  renderNowPlaying();
});
$('repeatBtn').addEventListener('click', async () => {
  repeat = (repeat + 1) % 3;
  if (isNative) await Native.setRepeat({ repeat });
  renderNowPlaying();
});
$('favBtn').addEventListener('click', () => { const tr = curTrack(); if (tr) toggleFav(tr); });
$('seek').addEventListener('input', e => {
  seeking = true;
  $('tCur').textContent = fmt(e.target.value / 1000 * duration);
});
$('seek').addEventListener('change', e => {
  seeking = false;
  seekTo(e.target.value / 1000 * duration);
});
$('volBtn').addEventListener('click', () => $('volRow').classList.toggle('hidden'));
$('vol').addEventListener('input', async e => {
  S.settings.volume = e.target.value / 100; save();
  if (isNative) await Native.setVolume({ volume: S.settings.volume });
  else audio.volume = S.settings.volume;
});
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
$('speedBtn').addEventListener('click', async () => {
  const i = RATES.indexOf(S.settings.rate);
  S.settings.rate = RATES[(i + 1) % RATES.length]; save();
  if (isNative) await Native.setRate({ rate: S.settings.rate });
  else audio.playbackRate = S.settings.rate;
  renderNowPlaying();
});
$('eqBtn').addEventListener('click', () => switchScreen('settings'));
$('sleepBtn').addEventListener('click', () => switchScreen('settings'));
$('search').addEventListener('input', e => { searchQ = e.target.value; renderLists(); });
document.querySelectorAll('.sortChip').forEach(c =>
  c.addEventListener('click', () => { sortMode = c.dataset.sort; renderLists(); }));
$('newPlaylistBtn').addEventListener('click', () => createPlaylist());
$('topSearchBtn').addEventListener('click', () => { switchScreen('library'); $('search').focus(); });
$('menuBtn').addEventListener('click', () => switchScreen('library'));
$('topMoreBtn').addEventListener('click', () => switchScreen('settings'));
function switchScreen(name) {
  document.querySelectorAll('.screen').forEach(s =>
    s.classList.toggle('active', s.id === 'screen-' + name));
  document.querySelectorAll('.navBtn').forEach(b =>
    b.classList.toggle('active', b.dataset.screen === name));
  window.scrollTo({ top: 0 });
}
document.querySelectorAll('.navBtn').forEach(b =>
  b.addEventListener('click', () => switchScreen(b.dataset.screen)));

/* ---------------- settings: theme / lang / EQ / sleep ---------------- */
function applyTheme() {
  document.documentElement.dataset.theme = S.settings.theme;
  document.querySelectorAll('.themeSwatch').forEach(s =>
    s.classList.toggle('on', s.dataset.theme === S.settings.theme));
}
document.querySelectorAll('.themeSwatch').forEach(s =>
  s.addEventListener('click', () => { S.settings.theme = s.dataset.theme; save(); applyTheme(); }));
document.querySelectorAll('.langChip').forEach(c =>
  c.addEventListener('click', () => {
    lang = c.dataset.lang; S.settings.lang = lang; save(); applyLang(); renderAll(); renderSleep(); renderSettingsExtras();
  }));
const EQ_PRESETS = {
  Flat: [0, 0, 0, 0, 0], Bass: [7, 5, 1, 0, 0], Vocal: [-2, 1, 5, 4, 1],
  Anime: [4, 2, 0, 4, 7], Treble: [0, 0, 1, 5, 8], Night: [3, 2, 0, -2, -4]
};
const EQ_LABELS = ['60', '230', '910', '3.6k', '14k'];
async function applyEq() {
  if (isNative) await Native.setEq({ gains: S.settings.eqGains });
  eqFilters.forEach((f, i) => { f.gain.value = S.settings.eqGains[i] || 0; });
  document.querySelectorAll('#eqPresets .chip').forEach(c =>
    c.classList.toggle('on', c.dataset.preset === S.settings.eqPreset));
  document.querySelectorAll('.eqBand input').forEach((inp, i) => {
    inp.value = S.settings.eqGains[i] || 0;
  });
}
function buildEq() {
  const pr = $('eqPresets'); pr.innerHTML = '';
  Object.keys(EQ_PRESETS).forEach(name => {
    const b = document.createElement('button');
    b.className = 'chip'; b.dataset.preset = name; b.textContent = name;
    b.addEventListener('click', () => {
      S.settings.eqPreset = name;
      S.settings.eqGains = EQ_PRESETS[name].slice();
      save(); applyEq();
    });
    pr.appendChild(b);
  });
  const bands = $('eqBands'); bands.innerHTML = '';
  EQ_LABELS.forEach((label, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'eqBand';
    wrap.innerHTML = `<input type="range" min="-12" max="12" step="1" value="${S.settings.eqGains[i] || 0}"><span>${label}</span>`;
    wrap.querySelector('input').addEventListener('input', e => {
      S.settings.eqGains[i] = Number(e.target.value);
      S.settings.eqPreset = 'Custom'; save(); applyEq();
    });
    bands.appendChild(wrap);
  });
}
function renderSleep() {
  const row = $('sleepRow'); row.innerHTML = '';
  const opts = [
    { label: t('sleepOff'), fn: () => { sleepAt = 0; sleepEndOfTrack = false; } },
    { label: '5 ' + t('minutes'), fn: () => { sleepAt = Date.now() + 5 * 60000; sleepEndOfTrack = false; } },
    { label: '15 ' + t('minutes'), fn: () => { sleepAt = Date.now() + 15 * 60000; sleepEndOfTrack = false; } },
    { label: '30 ' + t('minutes'), fn: () => { sleepAt = Date.now() + 30 * 60000; sleepEndOfTrack = false; } },
    { label: '60 ' + t('minutes'), fn: () => { sleepAt = Date.now() + 60 * 60000; sleepEndOfTrack = false; } },
    { label: t('endOfTrack'), fn: () => { sleepAt = 0; sleepEndOfTrack = true; } }
  ];
  opts.forEach(o => {
    const b = document.createElement('button');
    b.className = 'chip'; b.textContent = '🌙 ' + o.label;
    b.addEventListener('click', () => { o.fn(); toast('🌙 ' + o.label); });
    row.appendChild(b);
  });
}

/* ---------------- video player + subtitles ---------------- */
const video = $('videoEl');
let curVideo = null, vSeeking = false;
async function openVideo(v) {
  curVideo = v;
  if (playing) togglePlay();
  $('videoTitle').textContent = v.title;
  $('videoPlayer').classList.remove('hidden');
  showVideoControls();
  if (isNative && v.path && v.path.startsWith('content://') && !v.localPath) {
    toast('🎬 ' + t('preparingVideo'));
    const ret = await Native.materialize({ uri: v.path, id: v.id }).catch(() => null);
    if (ret && ret.path) { v.localPath = ret.path; save(); }
  }
  video.src = await mediaUrl(v);
  applySubSettings();
  attachSubTrack();
  video.addEventListener('loadedmetadata', function once() {
    video.removeEventListener('loadedmetadata', once);
    if (isFinite(video.duration)) {
      $('vDur').textContent = fmt(video.duration);
      if (!v.duration) { v.duration = video.duration; save(); }
    }
    const res = S.resume[v.id];
    if (res && res > 5 && (!video.duration || res < video.duration - 10)) {
      video.currentTime = res;
    }
    video.play().catch(() => {});
  });
}
function closeVideo() {
  if (curVideo) { S.resume[curVideo.id] = video.currentTime; save(); }
  video.pause(); video.removeAttribute('src'); video.load();
  $('videoPlayer').classList.add('hidden');
  curVideo = null; renderLists();
}
$('videoBack').addEventListener('click', closeVideo);
video.addEventListener('timeupdate', () => {
  if (!vSeeking && video.duration) {
    $('vSeek').value = Math.round(video.currentTime / video.duration * 1000);
  }
  $('vCur').textContent = fmt(video.currentTime);
  if (curVideo && Math.floor(video.currentTime) % 5 === 0) {
    S.resume[curVideo.id] = video.currentTime;
  }
});
video.addEventListener('play', () => $('vPlay').textContent = '⏸');
video.addEventListener('pause', () => {
  $('vPlay').textContent = '▶';
  if (curVideo) { S.resume[curVideo.id] = video.currentTime; save(); }
});
$('vPlay').addEventListener('click', () => video.paused ? video.play() : video.pause());
video.addEventListener('click', () => video.paused ? video.play() : video.pause());
$('vBack10').addEventListener('click', () => video.currentTime = Math.max(0, video.currentTime - 10));
$('vFwd10').addEventListener('click', () => video.currentTime += 10);
$('vSeek').addEventListener('input', () => vSeeking = true);
$('vSeek').addEventListener('change', e => {
  vSeeking = false;
  if (video.duration) video.currentTime = e.target.value / 1000 * video.duration;
});
$('vSpeed').addEventListener('click', () => {
  const i = RATES.indexOf(video.playbackRate);
  video.playbackRate = RATES[(i + 1) % RATES.length];
  $('vSpeed').textContent = video.playbackRate + '×';
});
$('vFull').addEventListener('click', () => {
  const el = $('videoPlayer');
  if (document.fullscreenElement) document.exitFullscreen();
  else if (el.requestFullscreen) el.requestFullscreen();
});
$('vSubs').addEventListener('click', () => $('subPanel').classList.toggle('hidden'));
function subSettings() {
  if (!curVideo) return null;
  if (!S.subs[curVideo.id]) {
    S.subs[curVideo.id] = { vtt: '', lang: 'ar', size: 100, color: '#ffffff', bg: '#000000', on: true };
  }
  return S.subs[curVideo.id];
}
let subTrackUrl = '';
function attachSubTrack() {
  video.querySelectorAll('track').forEach(x => x.remove());
  const s = subSettings();
  $('subLangLabel').textContent = s && s.vtt ? 'CC · ' + s.lang : '';
  if (!s || !s.vtt) return;
  if (subTrackUrl) URL.revokeObjectURL(subTrackUrl);
  subTrackUrl = URL.createObjectURL(new Blob([s.vtt], { type: 'text/vtt' }));
  const track = document.createElement('track');
  track.kind = 'subtitles'; track.label = s.lang; track.srclang = s.lang;
  track.src = subTrackUrl; track.default = true;
  video.appendChild(track);
  setTimeout(() => {
    if (video.textTracks[0]) video.textTracks[0].mode = s.on ? 'showing' : 'hidden';
  }, 60);
}
function applySubSettings() {
  const s = subSettings(); if (!s) return;
  $('subSize').value = s.size; $('subColor').value = s.color;
  $('subBg').value = s.bg; $('subLang').value = s.lang;
  video.style.setProperty('--cueSize', s.size + '%');
  video.style.setProperty('--cueColor', s.color);
  video.style.setProperty('--cueBg', s.bg + 'cc');
}
$('subImportBtn').addEventListener('click', () => $('fileSub').click());
$('fileSub').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f || !curVideo) return;
  const text = await f.text();
  const s = subSettings();
  s.vtt = window.SubaruID3.srtToVtt(text);
  s.on = true; save();
  attachSubTrack(); applySubSettings();
  toast('CC ' + t('subImported'));
});
$('subToggleBtn').addEventListener('click', () => {
  const s = subSettings(); if (!s) return;
  s.on = !s.on; save();
  if (video.textTracks[0]) video.textTracks[0].mode = s.on ? 'showing' : 'hidden';
});
[['subSize', 'size', Number], ['subColor', 'color', String],
 ['subBg', 'bg', String], ['subLang', 'lang', String]].forEach(([id, key, cast]) => {
  $(id).addEventListener('input', e => {
    const s = subSettings(); if (!s) return;
    s[key] = cast(e.target.value); save(); applySubSettings();
    if (key === 'lang') attachSubTrack();
  });
});


/* ---------------- home: suggestions + tiles ---------------- */
let suggestIds = [], suggestKey = '';
function computeSuggestions(force) {
  const key = S.tracks.length + ':' + (S.tracks[0] ? S.tracks[0].id : '');
  if (!force && key === suggestKey && suggestIds.length) return;
  suggestKey = key;
  const pool = S.tracks.slice();
  // favour favourites / played songs a little, still mostly random
  pool.sort(() => Math.random() - 0.5);
  pool.sort((a, b) => ((b.fav ? 1 : 0) + Math.min(1, (b.plays || 0) / 5)) -
                      ((a.fav ? 1 : 0) + Math.min(1, (a.plays || 0) / 5)) +
                      (Math.random() - 0.5));
  suggestIds = pool.slice(0, 8).map(x => x.id);
}
function renderHome() {
  const albums = new Set(S.tracks.map(x => x.album).filter(Boolean));
  const artists = new Set(S.tracks.map(x => x.artist).filter(Boolean));
  $('tileSongs').textContent = S.tracks.length + ' ' + t('songs');
  $('tileAlbums').textContent = albums.size + ' ' + t('albums').toLowerCase();
  $('tileArtists').textContent = artists.size + ' ' + t('artists').toLowerCase();
  $('tilePlaylists').textContent = S.playlists.length + ' ' + t('playlists').toLowerCase();
  $('homeEmpty').classList.toggle('hidden', S.tracks.length > 0);
  computeSuggestions(false);
  const sug = suggestIds.map(trackById).filter(Boolean);
  fillList($('forYouList'), sug, { queueIds: sug.map(x => x.id) });
  $('secForYou').classList.toggle('hidden', !sug.length);
  const recent = S.tracks.filter(x => x.lastPlayed)
    .sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 5);
  fillList($('homeRecentList'), recent, { queueIds: recent.map(x => x.id) });
  $('secRecent').classList.toggle('hidden', !recent.length);
  const most = S.tracks.filter(x => x.plays > 0)
    .sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 5);
  fillList($('homeMostList'), most, { queueIds: most.map(x => x.id) });
  $('secMost').classList.toggle('hidden', !most.length);
  const favs = S.tracks.filter(x => x.fav).slice(0, 5);
  fillList($('homeFavList'), favs, { queueIds: favs.map(x => x.id) });
  $('secFav').classList.toggle('hidden', !favs.length);
  /* library filter chip */
  const lf = $('libFilter');
  if (libFilter) {
    lf.classList.remove('hidden');
    lf.innerHTML = `<button class="chip accent">${libFilter.type === 'album' ? '💿' : '🎤'} ` +
      `${esc(libFilter.value)} <span>✕</span></button>`;
    lf.querySelector('button').addEventListener('click', () => {
      libFilter = null; renderLists();
    });
  } else {
    lf.classList.add('hidden'); lf.innerHTML = '';
  }
  renderStorageStats();
}
function groupModal(type) {
  const counts = {};
  S.tracks.forEach(x => {
    const v = x[type];
    if (v) counts[v] = (counts[v] || 0) + 1;
  });
  const names = Object.keys(counts).sort((a, b) => a.localeCompare(b));
  if (!names.length) { toast(t('emptyLib')); return; }
  modal(t(type === 'album' ? 'albums' : 'artists'),
    names.map(n => `<div style="padding:4px 0">${type === 'album' ? '💿' : '🎤'} ${esc(n)} · ${counts[n]}</div>`).join(''),
    names.slice(0, 12).map(n => ({
      label: n, fn: () => { libFilter = { type, value: n }; switchScreen('library'); renderLists(); }
    })).concat([{ label: t('cancel') }]));
}
document.querySelectorAll('.libTile').forEach(tile =>
  tile.addEventListener('click', () => {
    const kind = tile.dataset.tile;
    if (kind === 'songs') { libFilter = null; switchScreen('library'); renderLists(); }
    else if (kind === 'albums') groupModal('album');
    else if (kind === 'artists') groupModal('artist');
    else if (kind === 'playlists') switchScreen('library');
  }));
document.querySelectorAll('[data-goto]').forEach(b =>
  b.addEventListener('click', () => switchScreen(b.dataset.goto)));
$('refreshSuggestBtn').addEventListener('click', () => {
  computeSuggestions(true); renderHome();
});

/* ---------------- full player / mini player ---------------- */
function openPlayer() {
  $('queueSheet').classList.add('hidden');
  $('playerSheet').classList.remove('hidden');
  renderNowPlaying(); renderProgress();
}
function closePlayer() {
  $('playerSheet').classList.add('hidden');
  renderNowPlaying();
}
$('playerClose').addEventListener('click', closePlayer);
$('miniPlayer').addEventListener('click', e => {
  if (e.target.id === 'miniPlay' || e.target.id === 'miniNext') return;
  openPlayer();
});
$('miniPlay').addEventListener('click', e => { e.stopPropagation(); togglePlay(); });
$('miniNext').addEventListener('click', e => { e.stopPropagation(); nextTrack(true); });

/* ---------------- shuffle play (random, continuous) ---------------- */
async function shufflePlay(ids) {
  const list = (ids && ids.length ? ids : S.tracks.map(x => x.id))
    .filter(id => trackById(id));
  if (!list.length) { toast(t('emptyLib')); return; }
  shuffle = true;
  repeat = 1; // keep picking randomly, never stops at the end
  let idx = Math.floor(Math.random() * list.length);
  const cur = curTrack();
  if (list.length > 1 && cur && list[idx] === cur.id) {
    idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  }
  await playQueue(list, idx, true);
  openPlayer();
  toast('🔀 ' + t('shufflePlay'));
}
$('shufflePlayBtn').addEventListener('click', () => shufflePlay());
$('shufflePlayLibBtn').addEventListener('click', () =>
  shufflePlay(visibleTracks().map(x => x.id)));

/* ---------------- device scan ---------------- */
async function scanDevice(type, quiet) {
  if (!isNative) { toast(t('emptyLib')); return 0; }
  if (!quiet) toast('🔍 ' + t('scanning'));
  let ret;
  try { ret = await Native.scanMedia({ type }); }
  catch (e) { ret = null; }
  if (!ret || ret.denied) {
    if (!quiet) toast(t('scanDenied'));
    return 0;
  }
  const list = type === 'video' ? S.videos : S.tracks;
  let added = 0;
  (ret.items || []).forEach(it => {
    if (list.some(x => x.path === it.path ||
        (x.name === it.name && x.size === it.size && it.size > 0))) return;
    list.push({ id: it.id, kind: type, name: it.name, title: it.title,
      artist: it.artist || '', album: it.album || '', duration: it.duration || 0,
      path: it.path, artPath: it.artPath || '', size: it.size || 0,
      source: 'device', fav: false, plays: 0,
      addedAt: Date.now(), lastPlayed: 0 });
    added++;
  });
  if (added) { suggestKey = ''; save(); renderAll(); }
  if (!quiet) toast(added ? '🔍 ' + added + ' ' + t('scanAdded') : t('scanNone'));
  return added;
}
$('scanMusicBtn').addEventListener('click', () => scanDevice('audio'));
$('scanVideoBtn').addEventListener('click', () => scanDevice('video'));
$('scanHomeBtn').addEventListener('click', async () => {
  await scanDevice('audio');
  scanDevice('video', true);
});

/* ---------------- open-with (VIEW / SEND intents) ---------------- */
async function handleOpenItem(item) {
  if (!item || !item.path) return;
  const list = item.kind === 'video' ? S.videos : S.tracks;
  let existing = list.find(x => x.path === item.path);
  if (!existing) {
    existing = { id: item.id || uid(), kind: item.kind, name: item.name,
      title: item.title, artist: item.artist || '', album: item.album || '',
      duration: item.duration || 0, path: item.path,
      artPath: item.artPath || '', size: item.size || 0,
      source: 'open', fav: false, plays: 0,
      addedAt: Date.now(), lastPlayed: 0 };
    list.push(existing);
    save();
  }
  renderAll();
  if (item.kind === 'video') {
    switchScreen('explore');
    openVideo(existing);
  } else {
    const ids = S.tracks.map(x => x.id);
    await playQueue(ids, ids.indexOf(existing.id), true);
    openPlayer();
  }
}
if (isNative) {
  Native.addListener('openMedia', item => handleOpenItem(item));
}

/* ---------------- floating lyrics ---------------- */
function pushLyricsCache() {
  if (!isNative) return;
  const map = {};
  Object.keys(S.lyrics).forEach(id => {
    if (S.lyrics[id] && S.lyrics[id].synced) map[id] = S.lyrics[id].synced;
  });
  Native.saveLyricsCache({ json: JSON.stringify(map) }).catch(() => {});
}
async function setFloatingLyrics(on) {
  if (!isNative) { toast(t('floatingLyrics')); return; }
  if (on) {
    const tr = curTrack();
    if (tr && !S.lyrics[tr.id]) await fetchLyrics();
    pushLyricsCache();
  }
  const ret = await Native.setFloatingLyrics({ enabled: on }).catch(() => null);
  if (on && (!ret || !ret.granted)) {
    S.settings.floatingLyrics = false; save(); renderNowPlaying();
    toast('🪟 ' + t('floatingNeedPerm'));
    return;
  }
  S.settings.floatingLyrics = on; save(); renderNowPlaying();
  toast('🪟 ' + t(on ? 'floatingOn' : 'floatingOff'));
}
$('floatLyricsBtn').addEventListener('click', () =>
  setFloatingLyrics(!S.settings.floatingLyrics));

/* ---------------- settings extras ---------------- */
function chipRow(el, options, current, onPick) {
  el.innerHTML = '';
  options.forEach(o => {
    const b = document.createElement('button');
    b.className = 'chip' + (o.value === current ? ' on' : '');
    b.textContent = o.label;
    b.addEventListener('click', () => { onPick(o.value); });
    el.appendChild(b);
  });
}
function renderSettingsExtras() {
  chipRow($('crossfadeRow'),
    [0, 2, 4, 6, 8].map(v => ({
      value: v, label: v === 0 ? t('off') : v + t('seconds')
    })),
    S.settings.crossfade || 0,
    async v => {
      S.settings.crossfade = v; save(); renderSettingsExtras();
      if (isNative) await Native.setCrossfade({ seconds: v }).catch(() => {});
    });
  chipRow($('speedRow'),
    RATES.map(v => ({ value: v, label: v + '×' })),
    S.settings.rate,
    async v => {
      S.settings.rate = v; save(); renderSettingsExtras(); renderNowPlaying();
      if (isNative) await Native.setRate({ rate: v }).catch(() => {});
      else audio.playbackRate = v;
    });
  chipRow($('startScreenRow'),
    [{ value: 'home', label: t('home') },
     { value: 'library', label: t('library') },
     { value: 'explore', label: t('videos') }],
    S.settings.startScreen || 'home',
    v => { S.settings.startScreen = v; save(); renderSettingsExtras(); });
  const scanBtn = $('scanOnLaunchBtn');
  scanBtn.textContent = '🔍 ' + t('scanOnLaunch') + ': ' +
    (S.settings.scanOnLaunch ? '✓' : t('off'));
  scanBtn.classList.toggle('on', !!S.settings.scanOnLaunch);
  $('lyricsSize').value = S.settings.lyricsScale || 100;
  document.documentElement.style.setProperty('--lyrScale',
    (S.settings.lyricsScale || 100) / 100);
  renderStorageStats();
}
function renderStorageStats() {
  const el = $('storageStats');
  if (!el) return;
  const totalSec = S.tracks.reduce((a, x) => a + (x.duration || 0), 0);
  const mb = S.tracks.concat(S.videos)
    .reduce((a, x) => a + (x.size || 0), 0) / (1024 * 1024);
  const lyrCount = Object.keys(S.lyrics).length;
  el.innerHTML =
    '♫ ' + S.tracks.length + ' ' + t('songs') + ' · ' +
    Math.round(totalSec / 60) + ' ' + t('minutes') + '<br>' +
    '🎬 ' + S.videos.length + ' ' + t('videos') + ' · ' +
    '♫ ' + S.playlists.length + ' ' + t('playlists') + '<br>' +
    '🎤 ' + lyrCount + ' ' + t('lyrics') + ' · ' +
    mb.toFixed(0) + ' MB';
}
$('scanOnLaunchBtn').addEventListener('click', () => {
  S.settings.scanOnLaunch = !S.settings.scanOnLaunch;
  save(); renderSettingsExtras();
});
$('clearLyricsBtn').addEventListener('click', () => {
  S.lyrics = {}; save(); pushLyricsCache();
  toast('🎤 ' + t('lyricsCleared')); renderSettingsExtras();
});
$('lyricsSize').addEventListener('input', e => {
  S.settings.lyricsScale = Number(e.target.value); save();
  document.documentElement.style.setProperty('--lyrScale',
    S.settings.lyricsScale / 100);
});

/* ---------------- video controls: auto-hide + double-tap seek ---------------- */
let vHideTimer = 0;
function showVideoControls() {
  $('videoPlayer').classList.remove('controlsHidden');
  clearTimeout(vHideTimer);
  vHideTimer = setTimeout(() => {
    if (!video.paused && $('subPanel').classList.contains('hidden')) {
      $('videoPlayer').classList.add('controlsHidden');
    }
  }, 3000);
}
function flashCenter(icon) {
  const el = $('vCenterFlash');
  el.textContent = icon;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  setTimeout(() => el.classList.add('hidden'), 560);
}
function flashSeek(side, label) {
  const el = $('vSeekFlash');
  el.textContent = label;
  el.className = side;
  setTimeout(() => el.classList.add('hidden'), 650);
}
let lastTapAt = 0, lastTapX = 0, tapTimer = 0;
$('vTapLayer').addEventListener('click', e => {
  const now = Date.now();
  const w = window.innerWidth;
  const x = e.clientX;
  if (now - lastTapAt < 320 && Math.abs(x - lastTapX) < w * 0.35) {
    clearTimeout(tapTimer);
    lastTapAt = 0;
    if (x < w * 0.38) {
      video.currentTime = Math.max(0, video.currentTime - 10);
      flashSeek('left', '⏪ 10');
    } else if (x > w * 0.62) {
      video.currentTime += 10;
      flashSeek('right', '10 ⏩');
    } else {
      if (video.paused) { video.play(); flashCenter('▶'); }
      else { video.pause(); flashCenter('⏸'); }
    }
    showVideoControls();
    return;
  }
  lastTapAt = now; lastTapX = x;
  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => {
    const p = $('videoPlayer');
    if (p.classList.contains('controlsHidden')) showVideoControls();
    else p.classList.add('controlsHidden');
  }, 330);
});
video.addEventListener('play', showVideoControls);
$('vSubsTop').addEventListener('click', () => {
  $('subPanel').classList.toggle('hidden');
  showVideoControls();
});

/* ---------------- init ---------------- */
(function init() {
  applyTheme(); applyLang(); buildEq(); renderSleep(); renderSettingsExtras();
  if (S.settings.startScreen && S.settings.startScreen !== 'home') {
    switchScreen(S.settings.startScreen);
  }
  $('vol').value = Math.round(S.settings.volume * 100);
  if (S.lastTrackId && trackById(S.lastTrackId)) {
    queue = S.tracks.map(x => x.id);
    qIndex = queue.indexOf(S.lastTrackId);
    const tr = curTrack();
    duration = tr ? tr.duration || 0 : 0;
    computePeaks(tr);
  }
  renderAll(); drawViz();
  if (isNative) {
    pushLyricsCache();
    Native.getPendingOpen().then(ret => {
      if (ret && ret.item) handleOpenItem(ret.item);
    }).catch(() => {});
    if (S.settings.scanOnLaunch) {
      scanDevice('audio', true).then(() => scanDevice('video', true));
    } else if (!S.settings.scanOffered && S.tracks.length === 0) {
      S.settings.scanOffered = true; save();
      setTimeout(() => modal(t('scanOfferTitle'), '<div>' + esc(t('scanOfferBody')) + '</div>', [
        { label: '🔍 ' + t('scanNow'), accent: true, fn: async () => {
            await scanDevice('audio'); scanDevice('video', true);
          } },
        { label: t('later') }
      ]), 700);
    }
    Native.getState().then(st => {
      if (st && st.trackId && trackById(st.trackId)) {
        queue = S.tracks.map(x => x.id);
        qIndex = queue.indexOf(st.trackId);
        playing = !!st.playing;
        position = st.position || 0; duration = st.duration || duration;
        renderAll();
      }
    }).catch(() => {});
  }
})();
