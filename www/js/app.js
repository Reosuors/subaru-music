/* Subaru Music — offline music + video player.
   Native (Android APK): SubaruNative plugin -> foreground PlaybackService
   (background playback, media notification, widget).
   Web fallback: HTMLAudio + IndexedDB blobs + WebAudio EQ/visualizer. */
'use strict';
const { mediaDuration, seekTarget, restorePoint, sliderProgress } = window.SubaruPlayback;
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
  en: { checkUpdates:"Check for updates", newVersion:"New version available", downloadUpdate:"Download APK", dismissUpdate:"Dismiss update", updateNone:"No newer APK found.", updateError:"Could not check for updates. Try again when online.", readyToPlay:"Ready to play", chooseSong:"Choose a song from your library", paused:"Paused", pause:"Pause", openPlayer:"Open music player", closePlayer:"Close music player", closeVideo:"Close video", previous:"Previous", next:"Next", seekAudio:"Music position", seekVideo:"Video position", repeatOff:"Repeat off", repeatAll:"Repeat all", repeatOne:"Repeat one", loadingMedia:"Loading video…", videoError:"Could not play this video. Try importing it again or use a supported format.", audioError:"Could not play this song. Try importing it again or use a supported format.", tapPlay:"Press play to start", mute:"Mute", unmute:"Unmute", fullscreen:"Fullscreen", exitFullscreen:"Exit fullscreen", noFullscreen:"Fullscreen is unavailable on this device", backTen:"Back 10 seconds", forwardTen:"Forward 10 seconds", subtitles:"Subtitles", volume:"Volume",
    lyrics:'Lyrics', queue:'Queue', equalizer:'Equalizer', sleep:'Sleep', upNext:'Up Next',
    library:'Library', importMusic:'Import music', sortTitle:'Title', sortArtist:'Artist',
    sortRecent:'Recent', sortPlays:'Most played', favourites:'Favourites', playlists:'Playlists',
    newPlaylist:'New playlist', recentlyPlayed:'Recently played', videos:'Videos',
    importVideo:'Import video', settings:'Settings', language:'Language',
    sleepTimer:'Sleep timer', home:'Home', fetchLyrics:'Search online', editLyrics:'Paste / edit',
    save:'Save', importSubs:'Subtitle file (.srt/.vtt)', subSize:'Size', subColor:'Colour',
    subBg:'Background', subLang:'Language',
    emptyLib:'No songs yet. Import music from your phone — it stays offline inside the app.',
    emptyVideo:'No videos yet. Import videos from your phone and watch offline, with subtitle files if you have them.',
    aboutText:'Offline music & video player. Your songs live on your phone; only lyric search and update checks use the internet. Lyrics are cached for offline use.',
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
    scanVideos:'Scan for videos', storageFull:'Phone storage is full — covers stay in this session only.', emptyVideoShort:'Watch the videos on your phone here.',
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
    removedFromLib:'Removed from library (file kept on phone)',
    quickAccess:'Quick Access', music:'Music', history:'History', refresh:'Refresh',
    searchTitle:'Search', searchHint:'Type a song, artist or album name.',
    more:'More', playerSection:'Player', appSection:'App', playbackSection:'Playback',
    theme:'Theme', playlistTab:'Playlist',
    lyricsStyle:'Lyrics Style', audioQuality:'Audio Quality', videoQuality:'Video Quality',
    autoRotate:'Auto Rotate', about:'About', bassBoost:'Bass Boost', virtualizer:'Virtualizer',
    eqHint:'The equalizer works on the phone audio output, so it also applies while the app is in the background.',
    startTimer:'Start Timer', stopTimer:'Stop Timer', musicWillStopAfter:'Music will stop after',
    emptyPlaylists:'No playlists yet. Make one and add your songs to it.',
    dragHint:'Drag to move lyrics anywhere on screen',
    quality:'Quality', playbackSpeed:'Playback Speed', pip:'Picture in picture',
    off:'Off', on:'On', seekPreview:'Seek Preview', playlist:'Playlist', brightness:'Brightness',
    lockControls:'Lock controls', unlockControls:'Unlock controls',
    styleModern:'Modern', styleClassic:'Classic', styleMinimal:'Minimal',
    qualityHigh:'High', qualityBalanced:'Balanced', qualitySaver:'Saver', videoOriginal:'Original',
    themePurpleRed:'Purple Red', themeCrimson:'Crimson', themeMidnight:'Midnight Blue',
    themeSakura:'Sakura', themeEmerald:'Emerald',
    presetNormal:'Normal', presetRock:'Rock', presetPop:'Pop', presetClassical:'Classical',
    presetCustom:'Custom',
    sleep15:'15 Minutes', sleep30:'30 Minutes', sleep1h:'1 Hour', sleep2h:'2 Hours',
    timerSet:'Sleep timer set', timerOff:'Sleep timer off', floatingOnTop:'Always on top',
    nextVideo:'Next video', prevVideo:'Previous video', lyricsFor:'Lyrics' },
  ar: { checkUpdates:"تحقّق من التحديثات", newVersion:"نسخة جديدة متاحة", downloadUpdate:"تحميل APK", dismissUpdate:"إخفاء إشعار التحديث", updateNone:"ما في نسخة أحدث متاحة للتحميل.", updateError:"ما قدرنا نتحقق من التحديثات. جرّب مرة ثانية لما تكون متصل.", readyToPlay:"جاهز للتشغيل", chooseSong:"اختر أغنية من مكتبتك", paused:"متوقف مؤقتاً", pause:"إيقاف مؤقت", openPlayer:"افتح مشغّل الموسيقى", closePlayer:"أغلق مشغّل الموسيقى", closeVideo:"أغلق الفيديو", previous:"السابق", next:"التالي", seekAudio:"موضع الموسيقى", seekVideo:"موضع الفيديو", repeatOff:"التكرار متوقف", repeatAll:"تكرار الكل", repeatOne:"تكرار أغنية واحدة", loadingMedia:"جارٍ تحميل الفيديو…", videoError:"ما قدرنا نشغّل الفيديو. جرّب تستورده من جديد أو استخدم صيغة مدعومة.", audioError:"ما قدرنا نشغّل الأغنية. جرّب تستوردها من جديد أو استخدم صيغة مدعومة.", tapPlay:"اضغط تشغيل للبدء", mute:"كتم الصوت", unmute:"إعادة الصوت", fullscreen:"ملء الشاشة", exitFullscreen:"الخروج من ملء الشاشة", noFullscreen:"ملء الشاشة غير متاح على هذا الجهاز", backTen:"رجوع ١٠ ثوانٍ", forwardTen:"تقدّم ١٠ ثوانٍ", subtitles:"الترجمة", volume:"مستوى الصوت",
    lyrics:'الكلمات', queue:'قائمة التشغيل', equalizer:'الإيكولايزر', sleep:'النوم', upNext:'التالي',
    library:'المكتبة', importMusic:'استيراد موسيقى', sortTitle:'العنوان', sortArtist:'الفنان',
    sortRecent:'الأحدث', sortPlays:'الأكثر تشغيلاً', favourites:'المفضلة', playlists:'قوائم التشغيل',
    newPlaylist:'قائمة جديدة', recentlyPlayed:'شُغّلت مؤخراً', videos:'الفيديوهات',
    importVideo:'استيراد فيديو', settings:'الإعدادات', theme:'الثيم', language:'اللغة',
    sleepTimer:'مؤقّت النوم', home:'الرئيسية', playlistTab:'قوائم التشغيل', fetchLyrics:'بحث بالنت', editLyrics:'لصق / تعديل',
    save:'حفظ', importSubs:'ملف ترجمة (.srt/.vtt)', subSize:'الحجم', subColor:'اللون',
    subBg:'الخلفية', subLang:'اللغة',
    emptyLib:'ما في أغاني بعد. استورد موسيقى من موبايلك — تبقى أوفلاين داخل التطبيق.',
    emptyVideo:'ما في فيديوهات بعد. استورد فيديوهات من موبايلك وشاهدها أوفلاين، مع ملفات ترجمة إذا عندك.',
    aboutText:'مشغل موسيقى وفيديو أوفلاين. أغانيك على موبايلك؛ بس البحث عن الكلمات والتحقق من التحديثات يستخدموا النت، والكلمات تنحفظ للاستخدام بدون نت.',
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
    scanVideos:'افحص فيديوهات موبايلك', storageFull:'ذاكرة الموبايل ممتلئة — الأغلفة رح تختفي بعد إغلاق التطبيق.', emptyVideoShort:'شوف فيديوهات موبايلك من هون.',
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
    removedFromLib:'انشالت من المكتبة (الملف ضل بالموبايل)',
    quickAccess:'وصول سريع', music:'موسيقى', history:'السجل', refresh:'تحديث',
    searchTitle:'بحث', searchHint:'اكتب اسم أغنية أو فنان أو ألبوم.',
    more:'المزيد', playerSection:'المشغّل', appSection:'التطبيق', playbackSection:'التشغيل',
    lyricsStyle:'نمط الكلمات', audioQuality:'جودة الصوت', videoQuality:'جودة الفيديو',
    autoRotate:'الدوران التلقائي', about:'حول التطبيق', bassBoost:'تعزيز الباس',
    virtualizer:'الموسّع الصوتي',
    eqHint:'الإيكولايزر يشتغل على مخرج صوت الموبايل، فبيأثر كمان وانت برا التطبيق.',
    startTimer:'ابدأ المؤقّت', stopTimer:'أوقف المؤقّت', musicWillStopAfter:'الموسيقى رح توقف بعد',
    emptyPlaylists:'ما في قوائم بعد. اعمل قائمة وضيف أغانيك إلها.',
    dragHint:'اسحب الكلمات لتحرّكها بأي مكان على الشاشة',
    quality:'الجودة', playbackSpeed:'سرعة التشغيل', pip:'صورة داخل صورة',
    off:'إيقاف', on:'تشغيل', seekPreview:'معاينة البحث', playlist:'قائمة التشغيل', brightness:'السطوع',
    lockControls:'قفل الأزرار', unlockControls:'فتح الأزرار',
    styleModern:'عصري', styleClassic:'كلاسيكي', styleMinimal:'بسيط',
    qualityHigh:'عالي', qualityBalanced:'متوازن', qualitySaver:'موفّر', videoOriginal:'الأصلي',
    themePurpleRed:'بنفسجي أحمر', themeCrimson:'قرمزي', themeMidnight:'أزرق ليلي',
    themeSakura:'ساكورا', themeEmerald:'زمردي',
    presetNormal:'عادي', presetRock:'روك', presetPop:'بوب', presetClassical:'كلاسيكي',
    presetCustom:'مخصّص',
    sleep15:'١٥ دقيقة', sleep30:'٣٠ دقيقة', sleep1h:'ساعة', sleep2h:'ساعتين',
    timerSet:'انضبط مؤقّت النوم', timerOff:'انطفى مؤقّت النوم', floatingOnTop:'دائماً فوق التطبيقات',
    nextVideo:'الفيديو التالي', prevVideo:'الفيديو السابق', lyricsFor:'كلمات' }
};
let lang = 'en';
const t = k => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-aria-i18n]').forEach(el => el.setAttribute('aria-label', t(el.dataset.ariaI18n)));
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  $('search').placeholder = t('searchPh');
  if (typeof renderSettingsRows === 'function') renderSettingsRows();
  document.querySelectorAll('.langChip').forEach(c => c.classList.toggle('on', c.dataset.lang === lang));
}

/* ---------------- state ---------------- */
const LS_KEY = 'subaruMusic.v1';
const installedVersion = document.querySelector('meta[name=app-version]').content;
function showUpdate(release) {
  if (release) {
    $('updateVersion').textContent = 'v' + release.version;
    $('updateLink').href = release.url;
  } else $('updateLink').removeAttribute('href');
  $('updateNotice').classList.toggle('hidden', !release);
}
async function checkForUpdate(manual = false) {
  if (!manual) {
    try {
      const last = Number(localStorage.getItem('subaru.lastUpdateCheck')) || 0;
      if (Date.now() - last < 24 * 60 * 60 * 1000) {
        showUpdate(window.SubaruUpdates.newerRelease(JSON.parse(localStorage.getItem('subaru.lastRelease')), installedVersion));
        return;
      }
    } catch (_) { /* storage may be disabled */ }
  }
  const button = $('checkUpdateBtn');
  if (button.disabled) return;
  button.disabled = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const result = await fetch(window.SubaruUpdates.endpoint, {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
    });
    if (!result.ok) throw new Error('Update lookup unavailable');
    const json = await result.json();
    const release = window.SubaruUpdates.newerRelease(json, installedVersion);
    showUpdate(release);
    if (manual) {
      $('updateCheckStatus').textContent = t(release ? 'newVersion' : 'updateNone');
      if (release) $('updateNotice').scrollIntoView({ block: 'start' });
    }
    try {
      // Keep only the fields required to revalidate and render on the next launch.
      if (release) localStorage.setItem('subaru.lastRelease', JSON.stringify({
        tag_name: json.tag_name, draft: false, prerelease: false,
        assets: json.assets.filter(asset => asset?.browser_download_url === release.url)
      }));
      else localStorage.removeItem('subaru.lastRelease');
      localStorage.setItem('subaru.lastUpdateCheck', String(Date.now()));
    } catch (_) { }
  } catch (_) {
    if (manual) $('updateCheckStatus').textContent = t('updateError');
  } finally { clearTimeout(timeout); button.disabled = false; }
}
$('checkUpdateBtn').addEventListener('click', () => checkForUpdate(true));
$('dismissUpdate').addEventListener('click', () => $('updateNotice').classList.add('hidden'));
let S = {
  tracks: [], videos: [], playlists: [],
  settings: { theme: 'violet', lang: 'en', volume: 0.9, rate: 1,
              eqPreset: 'Normal', eqGains: [0, 0, 0, 0, 0, 0, 0, 0], eqEnabled: true,
              bassBoost: 0, virtualizer: false, virtAmount: 40,
              lyricsStyle: 'modern', audioQuality: 'high', videoQuality: '1080',
              autoRotate: true,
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
/* Settings written by an older build must still be valid after the redesign. */
(function migrateSettings() {
  const st = S.settings;
  const presets = ['Normal', 'Rock', 'Pop', 'Classical', 'Custom'];
  if (!Array.isArray(st.eqGains) || st.eqGains.length !== 8) st.eqGains = [0, 0, 0, 0, 0, 0, 0, 0];
  if (!presets.includes(st.eqPreset)) st.eqPreset = st.eqGains.some(v => v) ? 'Custom' : 'Normal';
  if (typeof st.eqEnabled !== 'boolean') st.eqEnabled = true;
  if (typeof st.bassBoost !== 'number') st.bassBoost = 0;
  if (typeof st.virtualizer !== 'boolean') st.virtualizer = false;
  if (typeof st.virtAmount !== 'number') st.virtAmount = 40;
  if (!['modern', 'classic', 'minimal'].includes(st.lyricsStyle)) st.lyricsStyle = 'modern';
  if (!['high', 'balanced', 'saver'].includes(st.audioQuality)) st.audioQuality = 'high';
  if (!['original', '1080', '720', '480'].includes(st.videoQuality)) st.videoQuality = '1080';
  if (typeof st.autoRotate !== 'boolean') st.autoRotate = true;
  if (!S.playlists) S.playlists = [];
})();
/* Cover art lives in IndexedDB, not in localStorage: base64 covers in the saved
   state filled the 5 MB quota on big libraries ("Storage full") and made every
   save() rewrite megabytes, which is what made moving around the app slow. */
const coverCache = {};
function pendingCovers() {
  const out = [];
  for (const it of [...S.tracks, ...S.videos]) {
    if (it.coverDataUrl && it.coverDataUrl.startsWith('data:')) out.push(it);
  }
  return out;
}
function stashCovers() {
  const list = pendingCovers();
  list.forEach(it => {
    coverCache[it.id] = it.coverDataUrl;
    it.hasCover = true;
    it.coverDataUrl = '';
    idb.put('covers', coverCache[it.id], it.id);
  });
  return list.length;
}
function save() {
  stashCovers();
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }
  catch (e) {
    // older builds may have left a bloated state behind: drop what we can and retry once
    S.tracks.forEach(x => { x.coverDataUrl = ''; });
    S.videos.forEach(x => { x.coverDataUrl = ''; });
    try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }
    catch (e2) { toast(t('storageFull')); }
  }
}
async function hydrateCovers() {
  try {
    const map = await idb.entries('covers');
    Object.assign(coverCache, map || {});
    if (Object.keys(coverCache).length) renderAll();
  } catch (e) { /* no covers yet */ }
}
const trackById = id => S.tracks.find(x => x.id === id);
const videoById = id => S.videos.find(x => x.id === id);
function coverUrl(item) {
  if (!item) return '';
  if (item.artPath) return fileSrc(item.artPath);
  return item.coverDataUrl || coverCache[item.id] || '';
}

/* IndexedDB for web-fallback media blobs */
const idb = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (this.db) return res(this.db);
      const r = indexedDB.open('subaru-music', 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
        if (!db.objectStoreNames.contains('covers')) db.createObjectStore('covers');
      };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async put(...a) {
    let store = 'media', blob, id;
    if (a.length === 3) { store = a[0]; blob = a[1]; id = a[2]; }
    else { id = a[0]; blob = a[1]; }   // legacy put(id, blob)
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(blob, id);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  },
  async entries(store) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const out = {};
      const rq = db.transaction(store).objectStore(store).openCursor();
      rq.onsuccess = () => {
        const c = rq.result;
        if (c) { out[c.key] = c.value; c.continue(); } else res(out);
      };
      rq.onerror = () => rej(rq.error);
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
let seeking = false, audioLoad = 0, loadedAudioId = '';
const icons = name => `<svg class="uiIcon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
function playAppearance(button, active, glyph = button) {
  const icon = active ? 'pause' : 'play';
  if (glyph.dataset.icon !== icon) { glyph.innerHTML = icons(icon); glyph.dataset.icon = icon; }
  button.setAttribute('aria-label', t(icon));
}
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
    EQ_FREQS.forEach((f, i) => {
      const b = actx.createBiquadFilter();
      b.type = i === 0 ? 'lowshelf' : (i === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking');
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
    await Native.setEq({ gains: eqEffectiveGains() });
    if (Native.setVirtualizer) {
      await Native.setVirtualizer({
        on: !!S.settings.virtualizer,
        strength: (Number(S.settings.virtAmount) || 0) / 100
      }).catch(() => {});
    }
    await Native.setCrossfade({ seconds: S.settings.crossfade || 0 });
    pushLyricsCache();
  } else {
    await loadWebTrack(autoplay);
  }
  renderAll();
}
async function loadWebTrack(autoplay) {
  const tr = curTrack(); if (!tr) return;
  const request = ++audioLoad;
  audio.pause();
  audio.removeAttribute('src'); audio.load();
  loadedAudioId = ''; playing = false;
  duration = tr.duration || 0; position = 0;
  renderNowPlaying(); renderProgress();
  if (autoplay) prepareWebAudio();
  const url = await mediaUrl(tr).catch(() => '');
  if (request !== audioLoad || curTrack()?.id !== tr.id) return;
  if (!url) { toast(t('audioError')); return; }
  loadedAudioId = tr.id;
  audio.src = url;
  audio.playbackRate = S.settings.rate;
  audio.volume = S.settings.volume;
  updateMediaSession();
  if (autoplay) await startWebAudio();
}
function prepareWebAudio() {
  ensureWebAudio();
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
}
async function startWebAudio() {
  prepareWebAudio();
  const request = audioLoad;
  try { await audio.play(); }
  catch (err) {
    if (request === audioLoad && err.name !== 'AbortError') {
      toast(t(err.name === 'NotAllowedError' ? 'tapPlay' : 'audioError'));
    }
  }
}
function updateMediaSession() {
  const tr = curTrack(); if (!tr || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: tr.title, artist: tr.artist || '', album: tr.album || '',
      artwork: coverUrl(tr) ? [{ src: coverUrl(tr), sizes: '512x512' }] : []
    });
    navigator.mediaSession.setActionHandler('play', () => togglePlay(true));
    navigator.mediaSession.setActionHandler('pause', () => togglePlay(false));
    navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack(true));
    navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
    navigator.mediaSession.setActionHandler('seekto', e => seekTo(e.seekTime));
  } catch (e) { /* optional */ }
}
async function togglePlay(force) {
  if (!curTrack()) {
    if (force === false) return;
    if (S.tracks.length) return playQueue(S.tracks.map(x => x.id), 0, true);
    if (!isNative) $('fileAudio').click(); else toast(t('emptyLib'));
    return;
  }
  if (isNative) {
    if (force === false) { await Native.pause(); return; }
    if (!nativeQueueSent) return playQueue(queue.length ? queue : S.tracks.map(x => x.id),
                                           Math.max(0, qIndex), true);
    if (force !== true || !playing) await Native.toggle();
  } else if (force === false || (force !== true && !audio.paused)) {
    audio.pause();
  } else if (loadedAudioId !== curTrack().id) {
    await loadWebTrack(true);
  } else {
    await startWebAudio();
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
  if (!mediaDuration(duration)) return;
  sec = seekTarget(sec, duration);
  if (!isNative && loadedAudioId !== curTrack()?.id) return;
  if (isNative && !nativeQueueSent) return;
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
    if (st.trackId) {
      const index = queue.indexOf(st.trackId);
      if (index >= 0) qIndex = index;
      else if (trackById(st.trackId)) { queue = [st.trackId]; qIndex = 0; }
    }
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
  audio.addEventListener('error', () => { if (loadedAudioId) toast(t('audioError')); });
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
    if (repeat === 2) { audio.currentTime = 0; startWebAudio(); }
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
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = actx || new AC(1, 1, 44100);
    const decoded = await ctx.decodeAudioData(buf);
    if (peaksTrackId !== tr.id) return;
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
  } catch (e) { if (peaksTrackId === tr.id) peaks = null; }
}
let vizPhase = 0;
function drawViz() {
  requestAnimationFrame(drawViz);
  updatePlaybackClock();
  if ($('playerSheet').classList.contains('hidden') || document.hidden) return;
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
}
function updatePlaybackClock() {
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
  playAppearance($('playBtn'), playing, $('playIcon'));
  document.body.classList.toggle('withTrack', !!tr);
  $('homeNowTitle').textContent = tr ? tr.title : 'Subaru Music';
  $('homeNowArtist').textContent = tr ? (tr.artist || t('unknownArtist')) : t('chooseSong');
  $('homePlaybackState').textContent = t(playing ? 'nowPlaying' : tr ? 'paused' : 'readyToPlay');
  $('homeCover').classList.toggle('hidden', !cov);
  $('homeCoverFallback').classList.toggle('hidden', !!cov);
  if (cov && $('homeCover').getAttribute('src') !== cov) $('homeCover').src = cov;
  playAppearance($('homePlay'), playing);
  $('homePrev').disabled = $('homeNext').disabled = !tr;
  $('homeFav').disabled = !tr;
  $('homeShuffle').disabled = !S.tracks.length;
  $('homeRepeat').disabled = !S.tracks.length;
  for (const id of ['homeFav', 'favBtn']) {
    $(id).classList.toggle('on', !!tr?.fav);
    $(id).setAttribute('aria-pressed', String(!!tr?.fav));
  }
  $('favBtn').classList.toggle('on', !!(tr && tr.fav));
  for (const id of ['shuffleBtn', 'homeShuffle']) {
    $(id).classList.toggle('on', shuffle);
    $(id).setAttribute('aria-pressed', String(shuffle));
  }
  for (const id of ['repeatBtn', 'homeRepeat']) {
    $(id).classList.toggle('on', repeat > 0);
    $(id).querySelector('sup').classList.toggle('hidden', repeat !== 2);
    $(id).setAttribute('aria-label', t(['repeatOff', 'repeatAll', 'repeatOne'][repeat]));
  }
  const speedValue = $('speedValue');
  if (speedValue) speedValue.textContent = S.settings.rate.toFixed(2).replace(/0$/, '') + '×';
  $('floatLyricsBtn').classList.toggle('on', !!S.settings.floatingLyrics);
  const floatSwitch = $('floatSwitch');
  if (floatSwitch) {
    floatSwitch.classList.toggle('on', !!S.settings.floatingLyrics);
    floatSwitch.setAttribute('aria-checked', String(!!S.settings.floatingLyrics));
  }
  const dragHint = $('lyricsDragHint');
  if (dragHint) dragHint.classList.toggle('on', !!S.settings.floatingLyrics);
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
    $('miniPlay').innerHTML = icons(playing ? 'pause' : 'play');
  }
}
function paintSeek(input, time, total, active) {
  if (!active) input.value = sliderProgress(time, total);
  input.style.setProperty('--pct', input.value / 10 + '%');
  input.setAttribute('aria-valuetext', fmt(Number(input.value) / 1000 * total) + ' / ' + fmt(total));
}
function renderProgress() {
  const available = !!mediaDuration(duration) && (isNative ? nativeQueueSent : !!loadedAudioId);
  for (const id of ['seek', 'homeSeek']) {
    $(id).disabled = !available;
    paintSeek($(id), position, duration, seeking === id);
  }
  const time = seeking ? Number($(seeking).value) / 1000 * duration : position;
  $('tCur').textContent = $('homeCur').textContent = fmt(time);
  $('tDur').textContent = $('homeDur').textContent = fmt(duration);
  $('miniProgressFill').style.width = sliderProgress(position, duration) / 10 + '%';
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
  renderPlaylistCards();
  renderSearch();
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
/* Home: the videos row, so watching something is one tap away */
function renderHomeVideos() {
  const row = $('homeVideoRow'), empty = $('homeVideoEmpty');
  if (!row || !empty) return;
  row.innerHTML = '';
  const vids = S.videos.slice(0, 8);
  vids.forEach(v => {
    const card = document.createElement('button');
    card.className = 'videoCard';
    const cov = coverUrl(v);
    const res = S.resume[v.id];
    card.innerHTML =
      '<div class="videoThumbWrap">' +
      (cov ? `<img src="${esc(cov)}" alt="">` : '<div class="videoThumbFb">🎬</div>') +
      '<div class="videoPlayBadge">▶</div>' +
      `<span class="videoDurBadge">${fmt(v.duration)}</span></div>` +
      `<div class="videoName">${esc(v.title)}</div>` +
      `<div class="videoMeta">${res ? '▶ ' + fmt(res) : fmt(v.duration)}</div>`;
    card.addEventListener('click', () => openVideo(v));
    row.appendChild(card);
  });
  row.classList.toggle('hidden', !vids.length);
  empty.classList.toggle('hidden', vids.length > 0);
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
  plViewId = p.id;
  const tracks = p.trackIds.map(trackById).filter(Boolean);
  $('plViewTitle').textContent = p.name;
  if (tracks.length) fillList($('plViewList'), tracks, { queueIds: p.trackIds.slice() });
  else $('plViewList').innerHTML = `<div class="empty">${esc(t('emptyLib'))}</div>`;
  switchScreen('plview');
}
let plViewId = '';
function currentPlaylist() { return S.playlists.find(x => x.id === plViewId) || null; }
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
  const headTitle = $('lyrSongTitle'), headArtist = $('lyrSongArtist');
  if (headTitle) headTitle.textContent = tr ? tr.title : '—';
  if (headArtist) headArtist.textContent = tr ? (tr.artist || t('unknownArtist')) : '—';
  const body2 = $('lyricsBody');
  if (body2) body2.dataset.style = S.settings.lyricsStyle || 'modern';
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
for (const id of ['playBtn', 'homePlay']) $(id).addEventListener('click', () => togglePlay());
for (const id of ['nextBtn', 'homeNext']) $(id).addEventListener('click', () => nextTrack(true));
for (const id of ['prevBtn', 'homePrev']) $(id).addEventListener('click', prevTrack);
for (const id of ['shuffleBtn', 'homeShuffle']) $(id).addEventListener('click', async () => {
  if (!curTrack() && id === 'homeShuffle') { await shufflePlay(undefined, false); return; }
  shuffle = !shuffle;
  if (isNative && nativeQueueSent) await Native.setShuffle({ shuffle });
  renderNowPlaying();
});
for (const id of ['repeatBtn', 'homeRepeat']) $(id).addEventListener('click', async () => {
  repeat = (repeat + 1) % 3;
  if (isNative && nativeQueueSent) await Native.setRepeat({ repeat });
  renderNowPlaying();
});
for (const id of ['favBtn', 'homeFav']) $(id).addEventListener('click', () => {
  const tr = curTrack(); if (tr) toggleFav(tr);
});
for (const id of ['seek', 'homeSeek']) {
  $(id).addEventListener('input', () => { seeking = id; renderProgress(); });
  $(id).addEventListener('change', e => {
    const target = e.target.value / 1000 * duration;
    seeking = false; seekTo(target);
  });
  for (const event of ['pointercancel', 'blur']) $(id).addEventListener(event, () => {
    if (seeking === id) { seeking = false; renderProgress(); }
  });
}
$('homeOpenPlayer').addEventListener('click', openPlayer);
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
$('eqBtn').addEventListener('click', () => { closePlayer(); switchScreen('equalizer'); });
$('sleepBtn').addEventListener('click', () => { closePlayer(); switchScreen('sleep'); });
$('search').addEventListener('input', e => {
  searchQ = e.target.value;
  const clear = $('searchClear');
  if (clear) clear.classList.toggle('hidden', !searchQ);
  renderSearch();
  renderLists();
});
document.querySelectorAll('.sortChip').forEach(c =>
  c.addEventListener('click', () => { sortMode = c.dataset.sort; renderLists(); }));
$('newPlaylistBtn').addEventListener('click', () => createPlaylist());
$('topSearchBtn').addEventListener('click', () => { switchScreen('search'); setTimeout(() => $('search').focus(), 120); });
$('menuBtn').addEventListener('click', openDrawer);
$('topMoreBtn').addEventListener('click', () => switchScreen('settings'));
const NAV_PARENT = { explore: 'home', equalizer: 'settings', sleep: 'settings', plview: 'playlist' };
function switchScreen(name) {
  document.body.classList.toggle('homeVisible', name === 'home');
  // first visit to the Videos tab on a fresh install: look for the phone's videos
  if (name === 'explore' && isNative && !S.videos.length && !S.settings.videoScanOffered) {
    S.settings.videoScanOffered = true; save();
    scanDevice('video', true);
  }
  document.querySelectorAll('.screen').forEach(s =>
    s.classList.toggle('active', s.id === 'screen-' + name));
  const navName = NAV_PARENT[name] || name;
  document.querySelectorAll('.navBtn').forEach(b =>
    b.classList.toggle('active', b.dataset.screen === navName));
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
  Normal: [0, 0, 0, 0, 0, 0, 0, 0], Rock: [5, 4, 2, -1, -2, 1, 3, 4],
  Pop: [-1, 2, 4, 3, 1, -1, 1, 2], Classical: [4, 2, 0, -1, -1, 0, 2, 3],
  Custom: null
};
const EQ_LABELS = ['60Hz', '150Hz', '230Hz', '910Hz', '3.6k', '6k', '14k', '16k'];
const EQ_FREQS = [60, 150, 230, 910, 3600, 6000, 14000, 16000];
const EQ_PRESET_KEYS = ['Normal', 'Rock', 'Pop', 'Classical', 'Custom'];
const presetLabel = name => t('preset' + name);
/* Bass boost is folded into the two lowest bands so the native equalizer
   (which has its own fixed band count) still applies it. */
function eqEffectiveGains() {
  const g = S.settings.eqGains.slice(0, 8);
  while (g.length < 8) g.push(0);
  if (!S.settings.eqEnabled) return g.map(() => 0);
  const bass = Number(S.settings.bassBoost) || 0;
  if (bass) { g[0] += bass; g[1] += bass * 0.6; }
  return g;
}
async function applyEq() {
  const gains = eqEffectiveGains();
  eqFilters.forEach((f, i) => { f.gain.value = gains[i] || 0; });
  if (isNative) {
    Native.setEq({ gains }).catch(() => {});
    if (Native.setVirtualizer) {
      Native.setVirtualizer({
        on: !!S.settings.virtualizer,
        strength: (Number(S.settings.virtAmount) || 0) / 100
      }).catch(() => {});
    }
  }
  document.querySelectorAll('#eqPresets .chip').forEach(c =>
    c.classList.toggle('on', c.dataset.preset === S.settings.eqPreset));
  document.querySelectorAll('#eqBands .eqBand input').forEach((inp, i) => {
    inp.value = S.settings.eqGains[i] || 0;
    inp.disabled = !S.settings.eqEnabled;
  });
  renderEqExtras();
}
function renderEqExtras() {
  const master = $('eqMaster');
  if (master) {
    master.classList.toggle('on', !!S.settings.eqEnabled);
    master.setAttribute('aria-checked', String(!!S.settings.eqEnabled));
  }
  const bass = $('eqBass');
  if (bass) bass.value = S.settings.bassBoost || 0;
  const bassVal = $('eqBassValue');
  if (bassVal) bassVal.textContent = '+' + (Number(S.settings.bassBoost) || 0) + ' dB';
  const virt = $('eqVirt');
  if (virt) {
    virt.classList.toggle('on', !!S.settings.virtualizer);
    virt.setAttribute('aria-checked', String(!!S.settings.virtualizer));
  }
  const amt = $('eqVirtAmt');
  if (amt) { amt.value = S.settings.virtAmount ?? 40; amt.disabled = !S.settings.virtualizer; }
  const rowVal = $('eqRowValue');
  if (rowVal) rowVal.textContent = presetLabel(S.settings.eqPreset) +
    (S.settings.eqEnabled ? '' : ' · ' + t('off'));
}
function buildEq() {
  const pr = $('eqPresets');
  if (pr) {
    pr.innerHTML = '';
    EQ_PRESET_KEYS.forEach(name => {
      const b = document.createElement('button');
      b.className = 'chip'; b.dataset.preset = name; b.textContent = presetLabel(name);
      b.addEventListener('click', () => {
        S.settings.eqPreset = name;
        if (EQ_PRESETS[name]) S.settings.eqGains = EQ_PRESETS[name].slice();
        S.settings.eqEnabled = true;
        save(); applyEq();
      });
      pr.appendChild(b);
    });
  }
  const bands = $('eqBands');
  if (bands) {
    bands.innerHTML = '';
    EQ_LABELS.forEach((label, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'eqBand';
      wrap.innerHTML = `<input type="range" min="-12" max="12" step="1" value="${S.settings.eqGains[i] || 0}" aria-label="${label}"><span>${label}</span>`;
      wrap.querySelector('input').addEventListener('input', e => {
        S.settings.eqGains[i] = Number(e.target.value);
        S.settings.eqPreset = 'Custom'; save(); applyEq();
      });
      bands.appendChild(wrap);
    });
  }
  applyEq();
}
/* ---------------- sleep timer screen ---------------- */
const SLEEP_OPTS = [
  { key: 'off', minutes: 0, label: () => t('sleepOff') },
  { key: '15', minutes: 15, label: () => t('sleep15') },
  { key: '30', minutes: 30, label: () => t('sleep30') },
  { key: '60', minutes: 60, label: () => t('sleep1h') },
  { key: '120', minutes: 120, label: () => t('sleep2h') },
  { key: 'track', minutes: -1, label: () => t('endOfTrack') }
];
let sleepChoice = '30';
function sleepActiveText() {
  if (sleepEndOfTrack) return t('endOfTrack');
  if (sleepAt > Date.now()) {
    const mins = Math.max(1, Math.round((sleepAt - Date.now()) / 60000));
    return mins + ' ' + t('minutes');
  }
  return '';
}
function renderSleepStatus() {
  const active = sleepActiveText();
  const chosen = (SLEEP_OPTS.find(o => o.key === sleepChoice) || SLEEP_OPTS[0]).label();
  const line = $('sleepStatusLine');
  if (line) line.textContent = t('musicWillStopAfter');
  const value = $('sleepStatusValue');
  if (value) value.textContent = active || chosen;
  const btn = $('sleepStart');
  if (btn) {
    btn.textContent = active ? t('stopTimer') : t('startTimer');
    btn.classList.toggle('on', !!active);
  }
  const rowVal = $('sleepRowValue');
  if (rowVal) rowVal.textContent = active || t('sleepOff');
}
function renderSleep() {
  const box = $('sleepOptions');
  if (box) {
    box.innerHTML = '';
    SLEEP_OPTS.forEach(o => {
      const b = document.createElement('button');
      b.className = 'sleepOpt' + (sleepChoice === o.key ? ' on' : '');
      b.innerHTML = `<span class="sDot"></span><span class="sLabel">${esc(o.label())}</span><span class="radio"></span>`;
      b.addEventListener('click', () => { sleepChoice = o.key; renderSleep(); });
      box.appendChild(b);
    });
  }
  renderSleepStatus();
}
function startSleepTimer() {
  if (sleepActiveText()) { sleepAt = 0; sleepEndOfTrack = false; renderSleepStatus(); toast('🌙 ' + t('timerOff')); return; }
  const o = SLEEP_OPTS.find(x => x.key === sleepChoice) || SLEEP_OPTS[0];
  if (o.minutes === 0) { sleepAt = 0; sleepEndOfTrack = false; }
  else if (o.minutes === -1) { sleepAt = 0; sleepEndOfTrack = true; }
  else { sleepAt = Date.now() + o.minutes * 60000; sleepEndOfTrack = false; }
  renderSleepStatus();
  toast('🌙 ' + (sleepActiveText() ? t('timerSet') : t('timerOff')));
}

/* ---------------- video player + subtitles ---------------- */
const video = $('videoEl');
let curVideo = null, vSeeking = false, videoRequest = 0, vSavedAt = 0, videoFocus = null;
function videoStatus(key) {
  $('videoStatus').textContent = key ? t(key) : '';
  $('videoStatus').classList.toggle('hidden', !key);
  if (key) showVideoControls();
}
async function openVideo(v) {
  if (curVideo) closeVideo(false);
  const request = ++videoRequest;
  curVideo = v;
  videoFocus = document.activeElement;
  vSavedAt = 0;
  $('videoName').textContent = v.title;
  $('videoPlayer').classList.remove('hidden');
  if (videoFocus?.matches(':focus-visible')) $('videoBack').focus({ preventScroll: true });
  setSubtitlePanel(false);
  renderVideoProgress(); syncVideoButtons(); videoStatus('loadingMedia');
  if (isNative) {
    if (nativeQueueSent || playing) await Native.pause().catch(() => {});
  } else {
    if (!loadedAudioId) audioLoad++; // cancel an audio source still being resolved
    audio.pause();
  }
  if (request !== videoRequest) return;
  if (isNative && v.path && v.path.startsWith('content://') && !v.localPath) {
    const ret = await Native.materialize({ uri: v.path, id: v.id }).catch(() => null);
    if (ret?.path) { v.localPath = ret.path; save(); }
  }
  if (request !== videoRequest) return;
  const url = await mediaUrl(v).catch(() => '');
  if (request !== videoRequest) return;
  if (!url) { videoStatus('videoError'); return; }
  video.src = url;
  video.playbackRate = 1;
  applySubSettings(); attachSubTrack(); syncVideoButtons();
}
function closeVideo(restoreFocus = true) {
  rememberVideo(true);
  ++videoRequest;
  curVideo = null; vSeeking = false;
  clearTimeout(vHideTimer); clearTimeout(tapTimer); lastTapAt = 0;
  clearTimeout(holdTimer); holdActive = false; holdJustEnded = false;
  video.pause(); video.removeAttribute('src'); video.load();
  nativeVideoOrientation('auto');
  detachSubTrack(); setSubtitlePanel(false);
  if (document.fullscreenElement === $('videoPlayer')) document.exitFullscreen().catch(() => {});
  $('videoPlayer').classList.add('hidden');
  if (restoreFocus) {
    const index = videoFocus ? [...$('videoGrid').children].indexOf(videoFocus) : -1;
    renderLists();
    videoFocus = $('videoGrid').children[index] || $('importVideoBtn');
  }
  if (restoreFocus && videoFocus?.isConnected) videoFocus.focus({ preventScroll: true });
  videoFocus = null;
}
function rememberVideo(flush) {
  if (!curVideo || !mediaDuration(video.duration)) return;
  const value = restorePoint(video.currentTime, video.duration);
  if (video.ended) delete S.resume[curVideo.id];
  else if (value || video.currentTime < 3) {
    if (value) S.resume[curVideo.id] = value;
    else delete S.resume[curVideo.id];
  } else delete S.resume[curVideo.id];
  if (flush || Date.now() - vSavedAt > 5000) { vSavedAt = Date.now(); save(); }
}
function renderVideoProgress() {
  const d = mediaDuration(video.duration);
  $('vSeek').disabled = !d;
  $('vCur').textContent = fmt(vSeeking ? $('vSeek').value / 1000 * d : video.currentTime);
  $('vDur').textContent = fmt(d);
  paintSeek($('vSeek'), video.currentTime, d, vSeeking);
}
function skipVideo(seconds) {
  const d = mediaDuration(video.duration);
  if (!d) return;
  video.currentTime = seekTarget(video.currentTime + seconds, d);
  renderVideoProgress(); showVideoControls();
}
function syncVideoButtons() {
  playAppearance($('vPlay'), !video.paused);
  $('vMute').setAttribute('aria-label', t(video.muted ? 'unmute' : 'mute'));
  $('vMute').setAttribute('aria-pressed', String(video.muted));
  const vSpeedEl = $('vSpeed');
  if (vSpeedEl) vSpeedEl.textContent = video.playbackRate + '×';
  if (typeof buildVideoPanel === 'function' && !$('vPanel').classList.contains('hidden')) buildVideoPanel();
  const full = document.fullscreenElement === $('videoPlayer');
  $('vFull').setAttribute('aria-label', t(full ? 'exitFullscreen' : 'fullscreen'));
  $('vFull').setAttribute('aria-pressed', String(full));
}
async function startVideo() {
  if (!curVideo || !video.getAttribute('src')) return;
  const request = videoRequest;
  try { await video.play(); }
  catch (err) {
    if (request === videoRequest && err.name !== 'AbortError') {
      videoStatus(err.name === 'NotAllowedError' ? 'tapPlay' : 'videoError');
    }
  }
}
function toggleVideo() { if (video.paused) startVideo(); else video.pause(); }
$('videoBack').addEventListener('click', () => closeVideo());
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && curVideo && !document.fullscreenElement) closeVideo();
});
video.addEventListener('loadedmetadata', () => {
  if (!curVideo) return;
  const d = mediaDuration(video.duration);
  if (d && !curVideo.duration) { curVideo.duration = d; save(); }
  const point = restorePoint(S.resume[curVideo.id], d);
  if (point) video.currentTime = point;
  renderVideoProgress(); videoStatus(''); startVideo();
});
video.addEventListener('error', () => { if (curVideo) videoStatus('videoError'); });
video.addEventListener('loadedmetadata', () => {
  if (video.videoWidth && video.videoHeight) {
    $('videoPlayer').style.setProperty('--vAR', (video.videoWidth / video.videoHeight).toFixed(4));
    // follow the video: a landscape video turns the phone, a vertical one stays upright
    if (S.settings.autoRotate) {
      nativeVideoOrientation(video.videoWidth >= video.videoHeight ? 'landscape' : 'portrait');
    }
  }
}, { once: true });
video.addEventListener('timeupdate', () => { renderVideoProgress(); rememberVideo(false); });
video.addEventListener('seeked', () => rememberVideo(true));
video.addEventListener('play', () => { syncVideoButtons(); videoStatus(''); showVideoControls(); });
video.addEventListener('pause', () => { syncVideoButtons(); if (curVideo) showVideoControls(); rememberVideo(true); });
video.addEventListener('ended', () => { rememberVideo(true); showVideoControls(); });
window.addEventListener('pagehide', () => rememberVideo(true));
$('vPlay').addEventListener('click', toggleVideo);
$('vMute').addEventListener('click', () => { video.muted = !video.muted; syncVideoButtons(); showVideoControls(); });
$('vBack10').addEventListener('click', () => skipVideo(-10));
$('vFwd10').addEventListener('click', () => skipVideo(10));
$('vSeek').addEventListener('input', () => { vSeeking = true; renderVideoProgress(); showVideoControls(); });
$('vSeek').addEventListener('change', e => {
  vSeeking = false;
  if (mediaDuration(video.duration)) video.currentTime = seekTarget(e.target.value / 1000 * video.duration, video.duration);
  renderVideoProgress();
});
for (const event of ['pointercancel', 'blur']) $('vSeek').addEventListener(event, () => { vSeeking = false; renderVideoProgress(); });
$('vSpeed')?.addEventListener('click', () => {
  video.playbackRate = RATES[(RATES.indexOf(video.playbackRate) + 1) % RATES.length];
  syncVideoButtons(); showVideoControls();
});
$('vFull').addEventListener('click', async () => {
  const el = $('videoPlayer');
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (el.requestFullscreen) await el.requestFullscreen();
    else if (video.webkitEnterFullscreen && video.webkitSupportsFullscreen) video.webkitEnterFullscreen();
    else toast(t('noFullscreen'));
  } catch (_) { toast(t('noFullscreen')); }
  showVideoControls();
});
function nativeVideoOrientation(mode) {
  if (!isNative || !Native.setOrientation) return;
  Native.setOrientation({ mode }).catch(() => {});
}
function lockVideoOrientation() {
  try {
    if (!S.settings.autoRotate) return;
    if (!screen.orientation || !screen.orientation.lock || !video.videoWidth) return;
    screen.orientation.lock(video.videoWidth >= video.videoHeight ? 'landscape' : 'portrait').catch(() => {});
  } catch (_) { /* orientation lock unsupported */ }
}
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement === $('videoPlayer')) lockVideoOrientation();
  else if (screen.orientation && screen.orientation.unlock) { try { screen.orientation.unlock(); } catch (_) {} }
  syncVideoButtons();
});
function setSubtitlePanel(open) {
  $('subPanel').classList.toggle('hidden', !open);
  $('vSubsTop').setAttribute('aria-expanded', String(open));
}
function subSettings() {
  if (!curVideo) return null;
  if (!S.subs[curVideo.id]) {
    S.subs[curVideo.id] = { vtt: '', lang: 'ar', size: 100, color: '#ffffff', bg: '#000000', on: true };
  }
  return S.subs[curVideo.id];
}
let subTrackUrl = '';
function detachSubTrack() {
  $('videoCaptions').classList.add('hidden');
  $('videoCaptions').textContent = '';
  video.querySelectorAll('track').forEach(x => x.remove());
  if (subTrackUrl) { URL.revokeObjectURL(subTrackUrl); subTrackUrl = ''; }
}
function attachSubTrack() {
  detachSubTrack();
  const s = subSettings();
  $('subLangLabel').textContent = s && s.vtt ? 'CC · ' + s.lang : '';
  if (!s || !s.vtt) return;
  subTrackUrl = URL.createObjectURL(new Blob([s.vtt], { type: 'text/vtt' }));
  const track = document.createElement('track');
  track.kind = 'subtitles'; track.label = s.lang; track.srclang = s.lang;
  track.src = subTrackUrl;
  video.appendChild(track);
  track.track.mode = 'hidden';
  track.track.addEventListener('cuechange', () => paintCaptions(track.track));
  track.addEventListener('load', () => paintCaptions(track.track));
}
function paintCaptions(track = video.querySelector('track')?.track) {
  const el = $('videoCaptions');
  if (track !== video.querySelector('track')?.track) return;
  const cues = subSettings()?.on && track?.activeCues ? Array.from(track.activeCues) : [];
  el.replaceChildren(...cues.map(cue => {
    const line = document.createElement('span');
    line.dir = 'auto';
    const raw = cue.getCueAsHTML().textContent.trim();
    const parts = raw.split('\n').map(x => x.trim()).filter(Boolean);
    if (parts.length > 1) {
      const main = document.createElement('span'); main.className = 'cueMain'; main.textContent = parts[0];
      const sub = document.createElement('span'); sub.className = 'cueSub'; sub.textContent = parts.slice(1).join(' ');
      line.append(main, sub);
    } else line.textContent = raw;
    return line;
  }));
  el.classList.toggle('hidden', !cues.length);
}
new ResizeObserver(() => {
  $('videoPlayer').style.setProperty('--controlsHeight', $('videoControls').offsetHeight + 'px');
}).observe($('videoControls'));
function applySubSettings() {
  const s = subSettings(); if (!s) return;
  $('subSize').value = s.size; $('subColor').value = s.color;
  $('subBg').value = s.bg; $('subLang').value = s.lang;
  $('videoPlayer').style.setProperty('--cueSize', s.size + '%');
  $('videoPlayer').style.setProperty('--cueColor', s.color);
  $('videoPlayer').style.setProperty('--cueBg', s.bg + 'cc');
}
$('subImportBtn').addEventListener('click', () => $('fileSub').click());
$('fileSub').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f || !curVideo) return;
  const request = videoRequest;
  const text = await f.text();
  if (request !== videoRequest) return;
  const s = subSettings();
  s.vtt = window.SubaruID3.srtToVtt(text);
  s.on = true; save();
  attachSubTrack(); applySubSettings();
  toast('CC ' + t('subImported'));
});
$('subToggleBtn').addEventListener('click', () => {
  const s = subSettings(); if (!s) return;
  s.on = !s.on; save();
  paintCaptions();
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
  for (const [id, count] of [['tileSongs', S.tracks.length], ['tileAlbums', albums.size], ['tileArtists', artists.size], ['tilePlaylists', S.playlists.length]]) {
    $(id).textContent = new Intl.NumberFormat(lang).format(count);
  }
  $('homeEmpty').classList.toggle('hidden', S.tracks.length > 0);
  $('scanHomeBtn').querySelector('[data-i18n]').textContent = t(isNative ? 'scanDevice' : 'importMusic');
  $('homeEmpty').querySelector('p').textContent = t(isNative ? 'emptyHome' : 'emptyLib');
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
  renderHomeVideos();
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
async function shufflePlay(ids, expand = true) {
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
  if (expand) openPlayer();
  toast('🔀 ' + t('shufflePlay'));
}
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
$('scanMusicBtn').addEventListener('click', () => isNative ? scanDevice('audio') : $('fileAudio').click());
$('scanVideoBtn').addEventListener('click', () => isNative ? scanDevice('video') : $('fileVideo').click());
$('scanHomeBtn').addEventListener('click', async () => {
  if (!isNative) { $('fileAudio').click(); return; }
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
  if (!curVideo) return;
  $('videoPlayer').classList.remove('controlsHidden');
  clearTimeout(vHideTimer);
  vHideTimer = setTimeout(() => {
    if (!video.paused && !vSeeking && !$('videoPlayer').matches(':focus-within') && $('subPanel').classList.contains('hidden')) {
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
  if (!curVideo) return;
  if (holdJustEnded) { holdJustEnded = false; return; }
  document.activeElement?.blur();
  const now = Date.now();
  const w = window.innerWidth;
  const x = e.clientX;
  if (now - lastTapAt < 320 && Math.abs(x - lastTapX) < w * 0.35) {
    clearTimeout(tapTimer);
    lastTapAt = 0;
    if (x < w * 0.38) {
      skipVideo(-5);
      flashSeek('left', '⏪ 5');
    } else if (x > w * 0.62) {
      skipVideo(5);
      flashSeek('right', '5 ⏩');
    } else {
      if (video.paused) { startVideo(); flashCenter('▶'); }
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
    else if (!video.paused && $('subPanel').classList.contains('hidden')) p.classList.add('controlsHidden');
  }, 330);
});
let holdTimer = 0, holdActive = false, holdJustEnded = false, holdRate = 1, holdPointer = null;
function endHoldSpeed() {
  clearTimeout(holdTimer); holdTimer = 0;
  if (holdActive) {
    holdActive = false; holdJustEnded = true;
    video.playbackRate = holdRate;
    $('vHoldFlash').classList.add('hidden');
    syncVideoButtons();
  }
}
$('vTapLayer').addEventListener('contextmenu', e => e.preventDefault());
$('vTapLayer').addEventListener('pointerdown', e => {
  if (!curVideo) return;
  const w = window.innerWidth, x = e.clientX;
  if (x >= w * 0.38 && x <= w * 0.62) return; // center strip stays tap-only
  holdPointer = e.pointerId;
  clearTimeout(holdTimer);
  holdTimer = setTimeout(() => {
    holdActive = true;
    holdRate = video.playbackRate;
    video.playbackRate = 2;
    $('vHoldFlash').textContent = '2×';
    $('vHoldFlash').classList.remove('hidden');
    syncVideoButtons();
  }, 260);
});
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
  $('vTapLayer').addEventListener(ev, e => {
    if (holdPointer === null || e.pointerId === holdPointer) { holdPointer = null; endHoldSpeed(); }
  });
}
$('videoControls').addEventListener('pointerdown', showVideoControls);
$('videoControls').addEventListener('focusout', showVideoControls);
$('vSubsTop').addEventListener('click', () => {
  setSubtitlePanel($('subPanel').classList.contains('hidden'));
  showVideoControls();
});

/* ================= redesigned screens (v1.3 UI) ================= */
const QUALITY_AUDIO = [
  { value: 'high', label: () => t('qualityHigh') },
  { value: 'balanced', label: () => t('qualityBalanced') },
  { value: 'saver', label: () => t('qualitySaver') }
];
const QUALITY_VIDEO = [
  { value: 'original', label: () => t('videoOriginal') },
  { value: '1080', label: () => '1080p' },
  { value: '720', label: () => '720p' },
  { value: '480', label: () => '480p' }
];
const LYRICS_STYLES = [
  { value: 'modern', label: () => t('styleModern') },
  { value: 'classic', label: () => t('styleClassic') },
  { value: 'minimal', label: () => t('styleMinimal') }
];
const THEME_LABELS = {
  violet: 'themePurpleRed', crimson: 'themeCrimson', midnight: 'themeMidnight',
  sakura: 'themeSakura', emerald: 'themeEmerald'
};

function setSwitch(el, on) {
  if (!el) return;
  el.classList.toggle('on', !!on);
  el.setAttribute('aria-checked', String(!!on));
}
function renderSettingsRows() {
  const set = (id, val) => { const el = $(id); if (el) el.textContent = val; };
  const ls = LYRICS_STYLES.find(x => x.value === S.settings.lyricsStyle) || LYRICS_STYLES[0];
  const aq = QUALITY_AUDIO.find(x => x.value === S.settings.audioQuality) || QUALITY_AUDIO[0];
  const vq = QUALITY_VIDEO.find(x => x.value === S.settings.videoQuality) || QUALITY_VIDEO[1];
  set('lyricsStyleValue', ls.label());
  set('audioQualityValue', aq.label());
  set('videoQualityValue', vq.label());
  set('themeValue', t(THEME_LABELS[S.settings.theme] || 'themePurpleRed'));
  set('languageValue', lang === 'ar' ? 'العربية' : 'English');
  setSwitch($('floatSwitch'), S.settings.floatingLyrics);
  setSwitch($('autoRotateSwitch'), S.settings.autoRotate);
  setSwitch($('scanLaunchSwitch'), S.settings.scanOnLaunch);
  renderEqExtras();
  renderSleepStatus();
}
function pickModal(title, options, current, onPick, note) {
  modal(title, note ? `<div>${esc(note)}</div>` : '',
    options.map(o => ({
      label: (o.value === current ? '✓ ' : '') + o.label(),
      accent: o.value === current,
      fn: () => onPick(o.value)
    })).concat([{ label: t('cancel') }]));
}
/* ---------------- playlists screen ---------------- */
function renderPlaylistCards() {
  const box = $('plScreenList');
  if (!box) return;
  box.innerHTML = '';
  const favs = S.tracks.filter(x => x.fav);
  const favCard = document.createElement('div');
  favCard.className = 'plCard primary';
  favCard.setAttribute('role', 'button');
  favCard.tabIndex = 0;
  favCard.innerHTML =
    `<span class="plThumb"><svg class="uiIcon"><use href="#i-heart"></use></svg></span>` +
    `<span class="plBody"><span class="plName">${esc(t('favourites'))}</span>` +
    `<span class="plCount">${favs.length} ${esc(t('songs'))}</span></span>` +
    `<button class="plPlay" aria-label="${esc(t('play'))}"><svg class="uiIcon"><use href="#i-play"></use></svg></button>`;
  favCard.addEventListener('click', e => {
    if (e.target.closest('.plPlay')) {
      if (!favs.length) return toast(t('emptyLib'));
      playQueue(favs.map(x => x.id), 0, true); openPlayer(); return;
    }
    libFilter = { type: 'fav', value: true };
    sortMode = 'fav'; renderLists(); switchScreen('library');
  });
  box.appendChild(favCard);
  S.playlists.forEach(p => {
    const tracks = p.trackIds.map(trackById).filter(Boolean);
    const cov = tracks.length ? coverUrl(tracks[0]) : '';
    const card = document.createElement('div');
    card.className = 'plCard';
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.innerHTML =
      `<span class="plThumb">${cov ? `<img src="${esc(cov)}" alt="">` :
        `<svg class="uiIcon"><use href="#i-list"></use></svg>`}</span>` +
      `<span class="plBody"><span class="plName">${esc(p.name)}</span>` +
      `<span class="plCount">${tracks.length} ${esc(t('songs'))}</span></span>` +
      `<button class="plPlay" aria-label="${esc(t('play'))}"><svg class="uiIcon"><use href="#i-play"></use></svg></button>`;
    card.addEventListener('click', e => {
      if (e.target.closest('.plPlay')) {
        if (!tracks.length) return toast(t('emptyLib'));
        playQueue(p.trackIds.slice(), 0, true); openPlayer(); return;
      }
      openPlaylist(p);
    });
    box.appendChild(card);
  });
  const empty = $('plEmpty');
  if (empty) empty.classList.toggle('hidden', S.playlists.length > 0);
}
/* ---------------- search screen ---------------- */
function renderSearch() {
  const box = $('searchResults');
  if (!box) return;
  const q = (searchQ || '').trim().toLowerCase();
  const hint = $('searchHint');
  if (hint) hint.classList.toggle('hidden', !!q);
  box.innerHTML = '';
  if (!q) return;
  const hits = S.tracks.filter(x =>
    (x.title + ' ' + (x.artist || '') + ' ' + (x.album || '')).toLowerCase().includes(q))
    .slice(0, 60);
  if (!hits.length) {
    box.innerHTML = `<div class="empty">${esc(t('emptyLib'))}</div>`;
    return;
  }
  fillList(box, hits, { queueIds: hits.map(x => x.id) });
}
/* ---------------- drawer ---------------- */
function openDrawer() {
  modal('SUBARU MUSIC', '', [
    { label: t('home'), accent: S.settings.startScreen === 'home', fn: () => switchScreen('home') },
    { label: t('library'), fn: () => switchScreen('library') },
    { label: t('searchTitle'), fn: () => switchScreen('search') },
    { label: t('playlists'), fn: () => switchScreen('playlist') },
    { label: t('videos'), fn: () => switchScreen('explore') },
    { label: t('equalizer'), fn: () => switchScreen('equalizer') },
    { label: t('sleepTimer'), fn: () => switchScreen('sleep') },
    { label: t('settings'), fn: () => switchScreen('settings') }
  ]);
}
/* ---------------- video overlay panel ---------------- */
function applyVideoQuality() {
  const pill = $('vQualityLabel');
  if (pill) {
    const opt = QUALITY_VIDEO.find(o => o.value === S.settings.videoQuality);
    pill.textContent = opt ? opt.label() : '';
  }
  if (!video) return;
  const map = { original: '', '1080': '1080px', '720': '720px', '480': '480px' };
  video.style.maxHeight = map[S.settings.videoQuality] || '';
}
function buildVideoPanel() {
  const speeds = $('vPanelSpeed');
  if (speeds) {
    speeds.innerHTML = '';
    [0.5, 1, 1.5, 2].forEach(v => {
      const b = document.createElement('button');
      b.className = 'vOpt' + (Math.abs(video.playbackRate - v) < 0.01 ? ' on' : '');
      b.innerHTML = `<span>${v.toFixed(2).replace(/0$/, '')}x</span><span class="radio"></span>`;
      b.addEventListener('click', () => {
        video.playbackRate = v;
        if (S.settings.rate !== v) { S.settings.rate = v; save(); renderSettingsExtras(); }
        buildVideoPanel(); syncVideoButtons();
      });
      speeds.appendChild(b);
    });
  }
  const quality = $('vPanelQuality');
  if (quality) {
    quality.innerHTML = '';
    QUALITY_VIDEO.filter(o => o.value !== 'original').forEach(o => {
      const b = document.createElement('button');
      b.className = 'vOpt' + (S.settings.videoQuality === o.value ? ' on' : '');
      b.innerHTML = `<span>${o.label()}</span><span class="radio"></span>`;
      b.addEventListener('click', () => {
        S.settings.videoQuality = o.value; save();
        applyVideoQuality(); buildVideoPanel(); renderSettingsRows();
      });
      quality.appendChild(b);
    });
  }
  if (typeof buildSubRadios === 'function') buildSubRadios();
}
function stepVideo(delta) {
  if (!curVideo || !S.videos.length) return;
  const i = S.videos.findIndex(v => v.id === curVideo.id);
  if (i < 0) return;
  const next = S.videos[(i + delta + S.videos.length) % S.videos.length];
  if (next && next.id !== curVideo.id) openVideo(next);
}
/* ---------------- init the redesigned shell ---------------- */
function initUi() {
  /* settings rows */
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('rowFloat', () => setFloatingLyrics(!S.settings.floatingLyrics));
  on('lyricsDragHint', () => setFloatingLyrics(!S.settings.floatingLyrics));
  on('rowLyricsStyle', () => pickModal(t('lyricsStyle'), LYRICS_STYLES, S.settings.lyricsStyle,
    v => {
      S.settings.lyricsStyle = v; save(); renderSettingsRows();
      const body = $('lyricsBody'); if (body) body.dataset.style = v;
    }));
  on('rowEq', () => switchScreen('equalizer'));
  on('rowSleep', () => switchScreen('sleep'));
  on('rowAudioQuality', () => pickModal(t('audioQuality'), QUALITY_AUDIO, S.settings.audioQuality,
    v => {
      S.settings.audioQuality = v; save(); renderSettingsRows(); applyEq();
      if (v === 'saver') toast(t('qualitySaver'));
    },
    t('qualityHigh') + ' / ' + t('qualityBalanced') + ' / ' + t('qualitySaver')));
  on('rowVideoQuality', () => pickModal(t('videoQuality'), QUALITY_VIDEO, S.settings.videoQuality,
    v => { S.settings.videoQuality = v; save(); applyVideoQuality(); renderSettingsRows(); buildVideoPanel(); }));
  on('rowAutoRotate', () => { S.settings.autoRotate = !S.settings.autoRotate; save(); renderSettingsRows(); });
  on('rowScanLaunch', () => { S.settings.scanOnLaunch = !S.settings.scanOnLaunch; save(); renderSettingsRows(); renderSettingsExtras(); });
  on('rowTheme', () => {
    const opts = Object.keys(THEME_LABELS).map(k => ({ value: k, label: () => t(THEME_LABELS[k]) }));
    pickModal(t('theme'), opts, S.settings.theme, v => {
      S.settings.theme = v; save(); applyTheme(); renderSettingsRows();
    });
  });
  on('rowLanguage', () => pickModal(t('language'),
    [{ value: 'en', label: () => 'English' }, { value: 'ar', label: () => 'العربية' }],
    lang, v => {
      lang = v; S.settings.lang = v; save(); applyLang(); renderAll(); renderSettingsRows();
    }));
  on('rowAbout', () => {
    modal('SUBARU MUSIC',
      `<div>v${esc(installedVersion)}</div><div style="margin-top:8px">${esc(t('aboutText'))}</div>`,
      [{ label: t('checkUpdates'), fn: () => { closeModal(); checkForUpdate(true); } },
       { label: t('cancel') }]);
  });
  /* equalizer screen */
  on('eqMaster', () => { S.settings.eqEnabled = !S.settings.eqEnabled; save(); applyEq(); });
  const bass = $('eqBass');
  if (bass) bass.addEventListener('input', e => {
    S.settings.bassBoost = Number(e.target.value); save(); applyEq();
  });
  const virt = $('eqVirt');
  if (virt) virt.addEventListener('click', () => {
    S.settings.virtualizer = !S.settings.virtualizer; save(); applyEq();
  });
  const virtAmt = $('eqVirtAmt');
  if (virtAmt) virtAmt.addEventListener('input', e => {
    S.settings.virtAmount = Number(e.target.value); save(); applyEq();
  });
  /* sleep screen */
  on('sleepStart', startSleepTimer);
  const legacySleep = $('sleepRow');
  if (legacySleep) legacySleep.innerHTML = '';
  setInterval(renderSleepStatus, 15000);
  /* search */
  on('searchClear', () => {
    const input = $('search');
    if (input) input.value = '';
    searchQ = ''; renderSearch(); renderLists();
    $('searchClear').classList.add('hidden');
  });
  /* quick access */
  document.querySelectorAll('.qaTile').forEach(tile =>
    tile.addEventListener('click', () => {
      const kind = tile.dataset.qa;
      if (kind === 'music') { libFilter = null; switchScreen('library'); }
      else if (kind === 'videos') switchScreen('explore');
      else if (kind === 'favorites') { sortMode = 'fav'; libFilter = null; renderLists(); switchScreen('library'); }
      else if (kind === 'history') {
        sortMode = 'recent'; libFilter = null; renderLists(); switchScreen('library');
      }
    }));
  /* queue shortcuts */
  const openQueue = () => { const b = $('queueBtn'); if (b) b.click(); };
  on('homeQueueBtn', openQueue);
  on('playerQueueTop', openQueue);
  /* playlist detail actions */
  on('plPlayAll', () => {
    const p = currentPlaylist();
    if (!p) return;
    if (!p.trackIds.length) return toast(t('emptyLib'));
    playQueue(p.trackIds.slice(), 0, true); openPlayer();
  });
  on('plShuffle', () => {
    const p = currentPlaylist();
    if (!p) return;
    shufflePlay(p.trackIds.slice());
  });
  on('plRename', () => {
    const p = currentPlaylist();
    if (!p) return;
    modal(t('rename'), `<input type="text" id="plNameInput" value="${esc(p.name)}">`, [
      { label: t('save'), accent: true, fn: () => {
          p.name = ($('plNameInput').value || p.name).trim() || p.name;
          save(); renderLists(); $('plViewTitle').textContent = p.name; } },
      { label: t('cancel') }]);
    setTimeout(() => { const i = $('plNameInput'); if (i) i.focus(); }, 60);
  });
  on('plDelete', () => {
    const p = currentPlaylist();
    if (!p) return;
    modal(t('delete'), `<div>${esc(p.name)}</div>`, [
      { label: t('delete'), accent: true, fn: () => {
          S.playlists = S.playlists.filter(x => x.id !== p.id);
          save(); renderLists(); switchScreen('playlist'); toast(t('removed')); } },
      { label: t('cancel') }]);
  });
  /* video overlay */
  on('vMenu', () => {
    const panel = $('vPanel');
    if (!panel) return;
    const open = panel.classList.contains('hidden');
    buildVideoPanel();
    panel.classList.toggle('hidden', !open);
    showVideoControls();
  });
  on('vLockRow', () => { $('vLock').click(); });
  const longPress = (id, fn) => {
    const el = $(id);
    if (!el) return;
    let timer = 0;
    const start = () => { clearTimeout(timer); timer = setTimeout(fn, 550); };
    const stop = () => clearTimeout(timer);
    for (const ev of ['pointerdown', 'touchstart']) el.addEventListener(ev, start);
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'touchend']) el.addEventListener(ev, stop);
  };
  longPress('vMenu', () => $('vLock').click());
  longPress('vFull', () => { if (video.requestPictureInPicture) video.requestPictureInPicture().catch(() => {}); });
  on('vLock', e => {
    const player = $('videoPlayer');
    const locked = player.classList.toggle('locked');
    $('vLock').setAttribute('aria-pressed', String(locked));
    $('vLock').setAttribute('aria-label', t(locked ? 'unlockControls' : 'lockControls'));
    showVideoControls();
  });
  on('vPrev', () => stepVideo(-1));
  on('vNext', () => stepVideo(1));
  const pip = $('vPip');
  if (pip && document.pictureInPictureEnabled && video.requestPictureInPicture) {
    pip.classList.remove('hidden');
    pip.addEventListener('click', () => {
      if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
      else video.requestPictureInPicture().catch(() => {});
    });
  }
  /* keep the overlay title in sync when a video opens */
  const baseOpenVideo = openVideo;
  openVideo = function (v) {
    const out = baseOpenVideo(v);
    const main = $('vTitleMain'), sub = $('vTitleSub');
    if (main) main.textContent = v.title;
    if (sub) sub.textContent = [v.album, fmt(v.duration)].filter(Boolean).join(' · ');
    const panel = $('vPanel');
    if (panel) panel.classList.add('hidden');
    $('videoPlayer').classList.remove('locked');
    applyVideoQuality();
    buildVideoPanel();
    return out;
  };
  applyVideoQuality();
  buildVideoPanel();
  const splash = $('splash');
  if (splash) setTimeout(() => {
    splash.classList.add('done');
    setTimeout(() => splash.remove(), 500);
  }, 900);
  renderSettingsRows();
  renderPlaylistCards();
  renderSearch();
  renderSleep();
  renderEqExtras();
}

/* ---------------- init ---------------- */
(function init() {
  $('installedVersion').textContent = 'v' + installedVersion;
  applyTheme(); applyLang(); buildEq(); renderSleep(); renderSettingsExtras();
  hydrateCovers();
  switchScreen(S.settings.startScreen || 'home');
  $('vol').value = Math.round(S.settings.volume * 100);
  if (S.lastTrackId && trackById(S.lastTrackId)) {
    queue = S.tracks.map(x => x.id);
    qIndex = queue.indexOf(S.lastTrackId);
    const tr = curTrack();
    duration = tr ? tr.duration || 0 : 0;
    computePeaks(tr);
  }
  renderAll(); drawViz();
  initUi();
  if (isNative) setTimeout(() => checkForUpdate(), 750);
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
        nativeQueueSent = true;
        playing = !!st.playing;
        position = st.position || 0; duration = st.duration || duration;
        renderAll();
      }
    }).catch(() => {});
  }
})();

/* ============ video player: rails, seek preview, panel subtitles ============ */
const SUB_LANG_LABELS = { ar: 'العربية', en: 'English', ja: '日本語', other: 'Other' };
function paintRail(input, label) {
  if (!input) return;
  const min = Number(input.min || 0), max = Number(input.max || 100);
  const pct = (Number(input.value) - min) / (max - min) * 100;
  input.style.setProperty('--pct', pct.toFixed(1) + '%');
  if (label) label.textContent = Math.round(Number(input.value)) + '%';
}
function applyVideoBrightness() {
  const el = $('vBright');
  if (!el) return;
  const v = Number(el.value);
  video.style.filter = v >= 100 ? '' : 'brightness(' + (v / 100).toFixed(2) + ')';
  S.settings.videoBrightness = v; save();
  paintRail(el, $('vBrightVal'));
}
function applyVideoVolume() {
  const el = $('vVol');
  if (!el) return;
  const v = Number(el.value);
  video.volume = v / 100;
  if (v > 0 && video.muted) video.muted = false;
  paintRail(el, $('vVolVal'));
}
function drawSeekPreview() {
  const c = $('vPreviewCanvas');
  if (!c || !video.videoWidth) return;
  const ctx = c.getContext('2d');
  try { ctx.drawImage(video, 0, 0, c.width, c.height); } catch (err) { /* frame not ready */ }
}
function syncAutoRotatePill() {
  const b = $('vAutoRotateBtn');
  if (b) b.setAttribute('aria-pressed', String(!!S.settings.autoRotate));
}
function buildSubRadios() {
  const host = $('vPanelSubs');
  if (!host) return;
  const s = subSettings();
  const live = !!s && s.on !== false && !!s.vtt;
  const rows = [
    { on: !live, label: 'Off', fn: () => {
        if (s) { s.on = false; save(); }
        paintCaptions(); buildSubRadios();
      } },
    { on: live, label: s && s.vtt ? (SUB_LANG_LABELS[s.lang] || s.lang) : 'Import subtitle file', fn: () => {
        if (!s) return;
        if (!s.vtt) { $('fileSub').click(); return; }
        s.on = true; save(); attachSubTrack(); buildSubRadios();
      } }
  ];
  host.replaceChildren(...rows.map(row => {
    const b = document.createElement('button');
    b.className = 'vOpt' + (row.on ? ' on' : '');
    b.innerHTML = '<span>' + esc(row.label) + '</span><span class="radio"></span>';
    b.addEventListener('click', row.fn);
    return b;
  }));
}
function openVideoPanel(section) {
  const panel = $('vPanel');
  if (!panel) return;
  buildVideoPanel();
  panel.classList.remove('hidden');
  if (section === 'quality') {
    const q = $('vPanelQuality');
    if (q && q.scrollIntoView) q.scrollIntoView({ block: 'nearest' });
  }
  showVideoControls();
}
$('vBright').addEventListener('input', () => { applyVideoBrightness(); showVideoControls(); });
$('vVol').addEventListener('input', () => { applyVideoVolume(); syncVideoButtons(); showVideoControls(); });
$('vQualityPill').addEventListener('click', () => openVideoPanel('quality'));
$('vPlaylistBtn').addEventListener('click', () => {
  const b = $('queueBtn');
  if (b) b.click();
  showVideoControls();
});
$('vAutoRotateBtn').addEventListener('click', () => {
  S.settings.autoRotate = !S.settings.autoRotate;
  save(); syncAutoRotatePill(); renderSettingsRows(); showVideoControls();
});
$('vSeek').addEventListener('input', () => { drawSeekPreview(); });
video.addEventListener('loadeddata', () => drawSeekPreview());
video.addEventListener('seeked', () => {
  if (!vSeeking) { drawSeekPreview(); renderVideoProgress(); }
});
$('vBright').value = String(S.settings.videoBrightness || 100);
paintRail($('vBright'), $('vBrightVal'));
paintRail($('vVol'), $('vVolVal'));
syncAutoRotatePill();

/* keep the new header in sync when a video opens */
const baseOpenVideo2 = openVideo;
openVideo = function (v) {
  const out = baseOpenVideo2(v);
  const thumb = $('vThumbImg');
  const cover = coverUrl(v);
  if (thumb) {
    if (cover) { thumb.src = cover; thumb.parentElement.classList.remove('hidden'); }
    else { thumb.removeAttribute('src'); thumb.parentElement.classList.add('hidden'); }
  }
  $('vVol').value = String(Math.round((video.muted ? 0 : video.volume) * 100));
  paintRail($('vVol'), $('vVolVal'));
  syncAutoRotatePill();
  buildSubRadios();
  return out;
};
