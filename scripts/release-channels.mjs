// Shared release policy for the website and R2. RC tags are the RC channel;
// the RC feed also follows final releases so RC users can reach the final build.
const TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-rc\.(0|[1-9]\d*))?$/;

export function parseSemverParts(version) {
  const m = TAG.exec(String(version || '').trim().replace(/^v?/, 'v'));
  if (!m) return null;
  const parts = m.slice(1, 4).map(Number);
  if (m[4] !== undefined) parts.push(Number(m[4]));
  if (!parts.every(Number.isSafeInteger)) return null;
  if (m[4] === undefined) parts.push(Infinity);
  return parts;
}

export function compareSemver(a, b) {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) throw new Error('Cannot compare invalid Flowie versions');
  for (let i = 0; i < 4; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

export function isRcTag(tag) {
  return /-rc\.\d+$/.test(tag);
}

// Never let drafts, non-release tags, or mistagged prereleases become stable.
// Match the main release pipeline: reject contradictory tag and GitHub metadata.
export function publishedReleases(releases) {
  return releases
    .filter((r) => r && r.draft === false && TAG.test(String(r.tag_name || '')) &&
      parseSemverParts(r.tag_name) && r.prerelease === isRcTag(r.tag_name))
    .sort((a, b) => compareSemver(b.tag_name, a.tag_name));
}

export function selectChannels(releases) {
  const sorted = publishedReleases(releases);
  return { stable: sorted.find((r) => !isRcTag(r.tag_name)) || null, rc: sorted[0] || null };
}

export const CHANNEL_FILES = {
  stable: ['stable.json', 'latest.json'],
  rc: ['rc.json', 'candidate.json'],
};

function parseSections(md) {
  const out = new Map();
  let cur = null;
  for (const line of String(md || '').split(/\r?\n/)) {
    if (line.startsWith('## [')) {
      const m = line.match(/^## \[([^\]]+)\](?:\s*-\s*(.+))?/);
      cur = m && parseSemverParts(m[1]) ? { version: m[1], date: (m[2] || '').trim(), lines: [] } : null;
      if (cur) out.set(cur.version, cur);
      continue;
    }
    if (cur && !(line.startsWith('[') && line.includes(']: '))) cur.lines.push(line);
  }
  return out;
}

export function buildChangelogHistory(changelogEn, changelogZh, targetVersion, includePrereleases, publishedTags) {
  const enMap = parseSections(changelogEn);
  const zhMap = parseSections(changelogZh);
  const entries = [];
  for (const [version, sec] of enMap) {
    const isPre = isRcTag(version);
    if (!includePrereleases && isPre) continue;
    if (publishedTags && !publishedTags.has(`v${version}`)) continue;
    if (compareSemver(version, targetVersion) > 0) continue;
    const en = sec.lines.join('\n').trim();
    const zh = zhMap.get(version)?.lines.join('\n').trim() || '';
    if (!en && !zh) continue;
    entries.push({ version, date: sec.date, prerelease: isPre, notes: { en, 'zh-CN': zh } });
  }
  return entries.sort((a, b) => compareSemver(b.version, a.version)).slice(0, 25);
}

// Nightly never participates in the tagged release selector. The separate, approved
// Nightly publisher must put a complete public manifest after immutable assets are signed.
const NIGHTLY_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-nightly\.(\d{8})\.([1-9]\d*)\.([1-9]\d*)$/;
const NIGHTLY_ASSETS = {
  macos_arm64: '-macos-arm64.dmg',
  macos_x64: '-macos-x64.dmg',
  windows_x64: '-windows-x64.zip',
  windows_x64_setup: '-windows-x64-setup.exe',
  linux_appimage: '-linux-x86_64.AppImage',
  linux_tar_gz: '-linux-x86_64.tar.gz',
};

export function validateNightlyManifest(raw, publicUrl) {
  if (!raw || raw.channel !== 'nightly' || raw.published !== true || raw.prerelease !== true ||
      raw.source !== 'main' || !/^[a-f0-9]{40}$/.test(raw.commit || '') ||
      typeof raw.version !== 'string' || raw.tag) return null;
  const version = NIGHTLY_VERSION.exec(raw.version);
  if (!version) return null;
  const [, major, minor, patch, day, run, attempt] = version;
  if (![major, minor, patch, run, attempt].map(Number).every(Number.isSafeInteger) ||
      raw.run_number !== Number(run) || raw.run_attempt !== Number(attempt)) return null;

  const date = day.slice(0, 4) + '-' + day.slice(4, 6) + '-' + day.slice(6);
  const calendar = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(calendar.valueOf()) || calendar.toISOString().slice(0, 10) !== date) return null;
  if (!raw.assets || Object.keys(raw.assets).length !== Object.keys(NIGHTLY_ASSETS).length) return null;

  const base = String(publicUrl).replace(/\/+$/, '');
  let parsedBase;
  try { parsedBase = new URL(base); } catch { return null; }
  if (parsedBase.protocol !== 'https:' || parsedBase.username || parsedBase.password ||
      parsedBase.search || parsedBase.hash) return null;
  const assets = {};
  for (const [key, suffix] of Object.entries(NIGHTLY_ASSETS)) {
    const asset = raw.assets[key];
    const name = 'Flowie-' + raw.version + suffix;
    // Do not permit release URLs, cross-origin URLs, path traversal, redirect parameters,
    // unsigned/missing files, or GitHub tag-based fallbacks in any Nightly asset.
    const url = base + '/nightly/' + raw.version + '/' + name;
    if (!asset || asset.name !== name || asset.url !== url ||
        asset.github_url || !/^[a-f0-9]{64}$/i.test(asset.sha256 || '') ||
        !Number.isSafeInteger(asset.size) || asset.size <= 0) return null;
    assets[key] = { name, url, sha256: asset.sha256.toLowerCase(), size: asset.size };
  }
  return {
    channel: 'nightly', published: true, version: raw.version, source: 'main',
    commit: raw.commit, run_number: raw.run_number, run_attempt: raw.run_attempt,
    date, prerelease: true, assets,
  };
}
