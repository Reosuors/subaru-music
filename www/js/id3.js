/* Subaru Music — ID3v2.3/2.4 + ID3v1 parser and LRC lyrics parser.
   Works in browser (window.SubaruID3) and Node (module.exports) for tests. */
(function (global) {
  'use strict';

  function decodeText(bytes, encoding) {
    try {
      if (encoding === 0) return new TextDecoder('iso-8859-1').decode(bytes);
      if (encoding === 1) return new TextDecoder('utf-16').decode(bytes);
      if (encoding === 2) return new TextDecoder('utf-16be').decode(bytes);
      return new TextDecoder('utf-8').decode(bytes);
    } catch (e) {
      var s = '';
      for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      return s;
    }
  }
  function clean(s) {
    return (s || '').replace(/\0.*$/s, '').replace(/\0/g, ' ').trim();
  }
  function bytesToBase64(bytes) {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    var bin = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(bin);
  }

  /* Parse an ArrayBuffer/Uint8Array of an MP3. Returns
     {title, artist, album, year, genre, coverDataUrl} (fields may be ''). */
  function parseID3(input) {
    var buf = input instanceof Uint8Array ? input : new Uint8Array(input);
    var out = { title: '', artist: '', album: '', year: '', genre: '', coverDataUrl: '' };
    if (buf.length > 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) { // "ID3"
      var ver = buf[3];
      var tagSize = ((buf[6] & 127) << 21) | ((buf[7] & 127) << 14) |
                    ((buf[8] & 127) << 7) | (buf[9] & 127);
      var pos = 10, end = Math.min(buf.length, 10 + tagSize);
      // Skip extended header if flagged (v2.3/v2.4)
      if (buf[5] & 0x40) {
        if (ver === 4) {
          var eh = ((buf[10] & 127) << 21) | ((buf[11] & 127) << 14) |
                   ((buf[12] & 127) << 7) | (buf[13] & 127);
          pos += eh;
        } else {
          var eh3 = (buf[10] << 24) | (buf[11] << 16) | (buf[12] << 8) | buf[13];
          pos += 4 + eh3;
        }
      }
      while (pos + 10 <= end) {
        var id = String.fromCharCode(buf[pos], buf[pos + 1], buf[pos + 2], buf[pos + 3]);
        if (!/^[A-Z0-9]{4}$/.test(id)) break;
        var size;
        if (ver === 4) {
          size = ((buf[pos + 4] & 127) << 21) | ((buf[pos + 5] & 127) << 14) |
                 ((buf[pos + 6] & 127) << 7) | (buf[pos + 7] & 127);
        } else {
          size = (buf[pos + 4] << 24) | (buf[pos + 5] << 16) |
                 (buf[pos + 6] << 8) | buf[pos + 7];
        }
        if (size <= 0 || pos + 10 + size > buf.length) break;
        var body = buf.subarray(pos + 10, pos + 10 + size);
        if (id[0] === 'T' && id !== 'TXXX') {
          var txt = clean(decodeText(body.subarray(1), body[0]));
          if (id === 'TIT2') out.title = txt;
          else if (id === 'TPE1') out.artist = txt;
          else if (id === 'TALB') out.album = txt;
          else if (id === 'TYER' || id === 'TDRC') out.year = txt.slice(0, 4);
          else if (id === 'TCON') out.genre = txt;
        } else if (id === 'APIC') {
          var enc = body[0], p = 1, mime = '';
          while (p < body.length && body[p] !== 0) { mime += String.fromCharCode(body[p]); p++; }
          p++; // mime NUL
          p++; // picture type
          // description, NUL-terminated (double NUL for UTF-16)
          if (enc === 1 || enc === 2) {
            while (p + 1 < body.length && !(body[p] === 0 && body[p + 1] === 0)) p += 2;
            p += 2;
          } else {
            while (p < body.length && body[p] !== 0) p++;
            p++;
          }
          if (p < body.length) {
            var img = body.subarray(p);
            out.coverDataUrl = 'data:' + (mime || 'image/jpeg') + ';base64,' + bytesToBase64(img);
          }
        } else if (id === 'USLT') {
          // unsynchronised lyrics: enc(1) lang(3) desc(NUL) text
          var e2 = body[0], q = 4;
          if (e2 === 1 || e2 === 2) {
            while (q + 1 < body.length && !(body[q] === 0 && body[q + 1] === 0)) q += 2;
            q += 2;
          } else {
            while (q < body.length && body[q] !== 0) q++;
            q++;
          }
          out.embeddedLyrics = clean(decodeText(body.subarray(q), e2));
        }
        pos += 10 + size;
      }
    }
    // ID3v1 fallback (last 128 bytes)
    if ((!out.title || !out.artist) && buf.length >= 128) {
      var t = buf.subarray(buf.length - 128);
      if (t[0] === 0x54 && t[1] === 0x41 && t[2] === 0x47) { // "TAG"
        var dec = function (a, b) { return clean(decodeText(t.subarray(a, b), 0)); };
        if (!out.title) out.title = dec(3, 33);
        if (!out.artist) out.artist = dec(33, 63);
        if (!out.album) out.album = dec(63, 93);
        if (!out.year) out.year = dec(93, 97);
      }
    }
    return out;
  }

  /* Parse LRC text -> [{time: seconds, text}] sorted. Handles multiple
     time tags per line and [offset:ms]. */
  function parseLRC(lrc) {
    if (!lrc) return [];
    var offset = 0, lines = [];
    var m = lrc.match(/\[offset:\s*(-?\d+)\s*\]/i);
    if (m) offset = parseInt(m[1], 10) / 1000;
    lrc.split(/\r?\n/).forEach(function (raw) {
      var tags = [], mm, re = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
      while ((mm = re.exec(raw)) !== null) {
        var frac = mm[3] ? parseInt((mm[3] + '00').slice(0, 3), 10) / 1000 : 0;
        tags.push(parseInt(mm[1], 10) * 60 + parseInt(mm[2], 10) + frac);
      }
      if (!tags.length) return;
      var text = raw.replace(/\[[^\]]*\]/g, '').trim();
      tags.forEach(function (t) { lines.push({ time: Math.max(0, t + offset), text: text }); });
    });
    lines.sort(function (a, b) { return a.time - b.time; });
    return lines;
  }

  /* Parse SRT -> WebVTT text (for <track>). VTT passes through. */
  function srtToVtt(srt) {
    if (/^\s*WEBVTT/.test(srt)) return srt;
    var body = srt.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
      .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
      .replace(/^\d+\s*$/gm, '');
    return 'WEBVTT\n\n' + body.trim() + '\n';
  }

  var api = { parseID3: parseID3, parseLRC: parseLRC, srtToVtt: srtToVtt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.SubaruID3 = api;
})(typeof window !== 'undefined' ? window : globalThis);
