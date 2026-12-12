/* Shared pure helpers for the offline players. */
(function (root) {
  'use strict';
  const clamp = (value, max) => Math.max(0, Math.min(max, value));
  const mediaDuration = value => Number.isFinite(value) && value > 0 ? value : 0;
  const seekTarget = (value, duration) => mediaDuration(duration) && Number.isFinite(value)
    ? clamp(value, duration) : 0;
  const restorePoint = (value, duration) => {
    const point = seekTarget(value, duration);
    return point >= 3 && duration - point > 3 ? point : 0;
  };
  const sliderProgress = (value, duration) => mediaDuration(duration)
    ? Math.round(seekTarget(value, duration) / duration * 1000) : 0;
  const api = { mediaDuration, seekTarget, restorePoint, sliderProgress };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SubaruPlayback = api;
})(globalThis);
