/* Official, read-only release discovery. Never launch or install an APK automatically. */
(function (root) {
  'use strict';
  const endpoint = 'https://api.github.com/repos/Reosuors/subaru-music/releases/latest';
  const origin = 'https://github.com/Reosuors/subaru-music/releases';
  function version(value) {
    if (typeof value !== 'string') return null;
    const match = /^v?(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.exec(value);
    return match && match.slice(1).map(Number);
  }
  function newerRelease(release, installedVersion) {
    if (!release || release.draft !== false || release.prerelease !== false) return null;
    const candidate = version(release.tag_name);
    const installed = version(installedVersion);
    if (!candidate || !installed) return null;
    const first = candidate.findIndex((part, i) => part !== installed[i]);
    if (first < 0 || candidate[first] < installed[first]) return null;
    const tag = release.tag_name;
    const apk = Array.isArray(release.assets) && release.assets.find(asset => {
      const name = asset?.name;
      return typeof name === 'string' && /^Subaru-Music(?:-v?\d+\.\d+\.\d+)?\.apk$/.test(name)
        && asset.state === 'uploaded' && asset.browser_download_url === `${origin}/download/${tag}/${name}`;
    });
    return apk ? { version: candidate.join('.'), url: apk.browser_download_url } : null;
  }
  const api = { endpoint, newerRelease };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SubaruUpdates = api;
})(globalThis);
