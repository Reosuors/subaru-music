'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { srtToVtt, parseLRC, parseID3 } = require('../www/js/id3.js');
const { seekTarget, restorePoint, sliderProgress } = require('../www/js/playback.js');
test('short or untagged audio does not throw while importing', () => {
  assert.equal(parseID3(new ArrayBuffer(5)).title || '', '');
});
test('LRC handles multiple timestamps and sorts the text', () => {
  const lines = parseLRC('[00:06.5][00:01.25]Again\n[00:03.000]Middle');
  assert.deepEqual(lines.map(l => l.text), ['Again', 'Middle', 'Again']);
  assert.deepEqual(lines.map(l => l.time), [1.25, 3, 6.5]);
});
test('SRT turns into usable VTT without changing Arabic captions', () => {
  assert.match(srtToVtt('1\r\n00:00:01,300 --> 00:00:05,000\r\nمرحبا'), /^WEBVTT\n\n00:00:01.300 --> 00:00:05.000\nمرحبا\n$/);
});
test('seeks clamp to media bounds and unknown duration stays at zero', () => {
  assert.equal(seekTarget(-10, 20), 0);
  assert.equal(seekTarget(30, 20), 20);
  assert.equal(seekTarget(30, Infinity), 0);
  assert.equal(sliderProgress(12, 24), 500);
  assert.equal(sliderProgress(Number.NaN, 24), 0);
});
test('resume points near the beginning or ending start from zero', () => {
  assert.equal(restorePoint(1, 24), 0);
  assert.equal(restorePoint(21, 24), 0);
  assert.equal(restorePoint(8, 24), 8);
});
const { newerRelease } = require('../www/js/updates.js');
const sample = (tag = 'v1.3.0') => ({
  draft: false, prerelease: false, tag_name: tag,
  assets: [{ name: 'Subaru-Music.apk', state: 'uploaded',
    browser_download_url: `https://github.com/Reosuors/subaru-music/releases/download/${tag}/Subaru-Music.apk` }]
});
test('update notice requires a newer stable version with an uploaded official APK', () => {
  assert.equal(newerRelease(sample(), '1.2.0').version, '1.3.0');
  assert.equal(newerRelease(sample('v1.11.0'), '1.2.0').version, '1.11.0');
  for (const t of ['v1.2.0', 'v1.1.0', 'v1.3.0-beta', 'v1.3']) assert.equal(newerRelease(sample(t), '1.2.0'), null);
  assert.equal(newerRelease({ ...sample(), draft: true }, '1.2.0'), null);
  assert.equal(newerRelease({ ...sample(), prerelease: true }, '1.2.0'), null);
  assert.equal(newerRelease({ ...sample(), assets: [] }, '1.2.0'), null);
  const debug = sample();
  debug.assets[0].name = 'app-debug.apk';
  debug.assets[0].browser_download_url = debug.assets[0].browser_download_url.replace('Subaru-Music.apk', 'app-debug.apk');
  assert.equal(newerRelease(debug, '1.2.0'), null);
});
test('update notice rejects nonofficial download targets', () => {
  const r = sample();
  for (const url of ['https://example.org/Subaru-Music.apk', 'https://github.com/other/subaru-music/releases/download/v1.3.0/Subaru-Music.apk', 'javascript:alert(1)']) {
    r.assets[0].browser_download_url = url;
    assert.equal(newerRelease(r, '1.2.0'), null);
  }
});
