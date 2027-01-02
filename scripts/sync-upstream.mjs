#!/usr/bin/env node
// Syncs upstream single-source-of-truth data from wesleyel/flowie at build time:
//   1. CHANGELOG.md & CHANGELOG.zh-CN.md -> .upstream/
//   2. GitHub Releases metadata          -> src/generated/releases.json (statically compiled into /download/)
//   3. Benchmark snapshots               -> src/generated/benchmarks.json (statically compiled into /dev/performance/)
//   4. Prebuilt browser app (web/dist)   -> public/app/

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChangelogHistory, CHANNEL_FILES, isRcTag, publishedReleases, selectChannels, validateNightlyManifest } from './release-channels.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const UPSTREAM_OUT = resolve(ROOT, '.upstream');
const GENERATED_DIR = resolve(ROOT, 'src/generated');
const PUBLIC_APP = resolve(ROOT, 'public/app');
const PUBLIC_UPDATES = resolve(ROOT, 'public/updates');
const REPO = process.env.FLOWIE_GITHUB_REPO || 'wesleyel/flowie';
const R2_PUBLIC_URL = (process.env.FLOWIE_R2_PUBLIC_URL || 'https://media.flowie.org').replace(/\/+$/, '');
const SITE_URL = (process.env.FLOWIE_SITE_URL || 'https://flowie.org').replace(/\/+$/, '');
const LOCAL_REPO_ENV = process.env.FLOWIE_REPO || process.env.FLOWIE_UPSTREAM_DIR;
const LOCAL_REPO = LOCAL_REPO_ENV ? resolve(LOCAL_REPO_ENV) : null;

mkdirSync(UPSTREAM_OUT, { recursive: true });
mkdirSync(GENERATED_DIR, { recursive: true });

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'flowie-site-builder',
};
let token = process.env.GITHUB_TOKEN || '';
if (!token) {
  try {
    token = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {}
}
if (token) {
  headers.Authorization = `Bearer ${token}`;
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'flowie-site-builder' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return await res.text();
}

async function syncChangelogs() {
  for (const file of ['CHANGELOG.md', 'CHANGELOG.zh-CN.md', 'todo.txt']) {
    const localPath = LOCAL_REPO ? resolve(LOCAL_REPO, file) : null;
    const targetPath = resolve(UPSTREAM_OUT, file);
    if (localPath && existsSync(localPath)) {
      writeFileSync(targetPath, readFileSync(localPath, 'utf8'));
      console.log(`[sync-upstream] copied ${file} from ${localPath}`);
    } else {
      const rawUrl = `https://raw.githubusercontent.com/${REPO}/main/${file}`;
      const content = await fetchText(rawUrl);
      writeFileSync(targetPath, content);
      console.log(`[sync-upstream] fetched ${file} from ${rawUrl}`);
    }
  }
}

function pickAsset(assets, version, suffix) {
  const hit = (assets || []).find(
    (a) => a && typeof a.name === 'string' && a.name === `Flowie-${version}${suffix}`
  );
  if (!hit) return null;
  const shaHit = (assets || []).find((a) => a && a.name === `${hit.name}.sha256`);
  return {
    name: hit.name,
    url: hit.browser_download_url,
    sha256Url: shaHit ? shaHit.browser_download_url : null,
    sha256: /^sha256:([a-f0-9]{64})$/i.exec(hit.digest || '')?.[1]?.toLowerCase() || '',
    size: hit.size ?? 0,
  };
}

function extractChangelogSection(filename, version) {
  const filePath = resolve(UPSTREAM_OUT, filename);
  if (!existsSync(filePath)) return '';
  const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);
  const prefix = `## [${version}]`;
  let found = false;
  const body = [];
  for (const line of lines) {
    if (line.startsWith('## [')) {
      if (found) break;
      if (line.startsWith(prefix)) {
        found = true;
        continue;
      }
    }
    if (!found) continue;
    if (line.startsWith('[') && line.includes(']: ')) continue;
    body.push(line);
  }
  return body.join('\n').trim();
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'flowie-site-builder' }, redirect: 'follow' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchSha256SumsMap(url) {
  const map = new Map();
  if (!url) return map;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'flowie-site-builder' }, redirect: 'follow' });
    if (!res.ok) return map;
    const text = await res.text();
    for (const line of text.split(/\r?\n/)) {
      const m = line.trim().match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
      if (m) {
        map.set(m[2].trim(), m[1].toLowerCase());
      }
    }
  } catch {}
  return map;
}

async function fetchSha256Text(url) {
  if (!url) return '';
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'flowie-site-builder' }, redirect: 'follow' });
    if (!res.ok) return '';
    const text = (await res.text()).trim();
    const token = text.split(/\s+/)[0] || '';
    return /^[a-f0-9]{64}$/i.test(token) ? token.toLowerCase() : '';
  } catch {
    return '';
  }
}

async function buildUpdateManifest(release, r2Manifest, includePrereleases, publishedTags) {
  if (!release) return null;
  const history = buildChangelogHistory(
    readFileSync(resolve(UPSTREAM_OUT, 'CHANGELOG.md'), 'utf8'),
    readFileSync(resolve(UPSTREAM_OUT, 'CHANGELOG.zh-CN.md'), 'utf8'),
    release.version, includePrereleases, publishedTags,
  );
  const r2Assets = r2Manifest?.tag === release.tag && r2Manifest.version === release.version &&
    r2Manifest.prerelease === isRcTag(release.tag) ? r2Manifest.assets : null;
  const sumsMap = await fetchSha256SumsMap(release.sha256SumsUrl);
  const mappings = [
    ['macos_arm64', release.macosArm64],
    ['macos_x64', release.macosX64],
    ['macos', release.macosZip],
    ['windows_x64', release.windowsZip],
    ['windows_x64_setup', release.windowsSetup],
    ['linux_appimage', release.linuxAppImage],
    ['linux_tar_gz', release.linuxTarGz],
  ];
  const assets = {};
  await Promise.all(
    mappings.map(async ([key, asset]) => {
      if (!asset) return;
      const cached = r2Assets?.[key];
      const cachedSha = cached?.name === asset.name && cached.size === asset.size &&
        cached.url === `${R2_PUBLIC_URL}/releases/${release.tag}/${asset.name}` &&
        /^[a-f0-9]{64}$/i.test(cached.sha256) ? cached.sha256 : '';
      const sha256 = sumsMap.get(asset.name) || asset.sha256 || (await fetchSha256Text(asset.sha256Url)) || cachedSha;
      if (!sha256) return; // Never offer an unverified installer to the in-app updater.
      assets[key] = {
        name: asset.name,
        url: asset.cdnUrl || asset.url,
        github_url: asset.url,
        sha256,
        size: asset.size ?? 0,
      };
    })
  );
  return {
    version: release.version,
    tag: release.tag,
    date: release.date,
    prerelease: isRcTag(release.tag),
    url: `${SITE_URL}/changelog/#${release.tag}`,
    notes: {
      en: extractChangelogSection('CHANGELOG.md', release.version),
      'zh-CN': extractChangelogSection('CHANGELOG.zh-CN.md', release.version),
    },
    history,
    assets,
  };
}

function attachCdnUrls(release, r2Manifest) {
  if (!release || !r2Manifest || r2Manifest.tag !== release.tag || !r2Manifest.assets) return;
  const pairs = [
    ['macosArm64', 'macos_arm64'],
    ['macosX64', 'macos_x64'],
    ['macosZip', 'macos'],
    ['windowsZip', 'windows_x64'],
    ['windowsSetup', 'windows_x64_setup'],
    ['linuxAppImage', 'linux_appimage'],
    ['linuxTarGz', 'linux_tar_gz'],
  ];
  for (const [field, key] of pairs) {
    const asset = release[field];
    const cdn = r2Manifest.assets[key];
    if (asset && cdn?.name === asset.name && cdn.url === `${R2_PUBLIC_URL}/releases/${release.tag}/${asset.name}` && /^[a-f0-9]{64}$/i.test(cdn.sha256)) {
      asset.cdnUrl = cdn.url;
    }
  }
}

async function attachR2AssetsIfMirrored(release) {
  if (!release || !release.tag) return;
  const fields = ['macosArm64', 'macosX64', 'macosZip', 'windowsZip', 'windowsSetup', 'linuxAppImage', 'linuxTarGz'];
  await Promise.all(fields.map(async (field) => {
    const asset = release[field];
    if (!asset?.name || asset.cdnUrl) return;
    const url = `${R2_PUBLIC_URL}/releases/${release.tag}/${asset.name}`;
    try {
      const res = await fetch(url, { method: 'HEAD', headers: { 'User-Agent': 'flowie-site-builder' }, redirect: 'follow' });
      if (res.ok) asset.cdnUrl = url;
    } catch {}
  }));
}

function stripInternalAssetFields(release) {
  delete release.sha256SumsUrl;
  for (const field of ['macosArm64', 'macosX64', 'macosZip', 'windowsZip', 'windowsSetup', 'linuxAppImage', 'linuxTarGz']) {
    if (release[field]) {
      delete release[field].sha256Url;
      delete release[field].sha256;
    }
  }
  return release;
}

async function syncReleasesStatic() {
  const targetPath = resolve(GENERATED_DIR, 'releases.json');
  const [r2Latest, r2Candidate] = await Promise.all([
    fetchJsonSafe(`${R2_PUBLIC_URL}/updates/stable.json`).then((m) => m || fetchJsonSafe(`${R2_PUBLIC_URL}/updates/latest.json`)),
    fetchJsonSafe(`${R2_PUBLIC_URL}/updates/rc.json`).then((m) => m || fetchJsonSafe(`${R2_PUBLIC_URL}/updates/candidate.json`)),
  ]);

  let normalized = null;
  try {
    const all = [];
    for (let page = 1; ; page++) {
      const res = await fetch(
        `https://api.github.com/repos/${REPO}/releases?per_page=100&page=${page}`,
        { headers }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const batch = await res.json();
      if (!Array.isArray(batch)) throw new Error('Invalid releases API response');
      if (batch.length === 0) break;
      all.push(...batch);
      if (batch.length < 100) break;
    }

    normalized = publishedReleases(all)
      .map((r) => {
        const version = String(r.tag_name || '').replace(/^v/, '');
        const isCandidate = isRcTag(r.tag_name);
        const sumsHit = (r.assets || []).find((a) => a && a.name === 'SHA256SUMS.txt');
        const item = {
          tag: r.tag_name,
          version,
          date: String(r.published_at || '').slice(0, 10),
          url: r.html_url,
          isCandidate,
          sha256SumsUrl: sumsHit ? sumsHit.browser_download_url : null,
          macosArm64: pickAsset(r.assets, version, '-macos-arm64.dmg'),
          macosX64: pickAsset(r.assets, version, '-macos-x64.dmg'),
          macosZip: pickAsset(r.assets, version, '-macos.zip'),
          windowsZip: pickAsset(r.assets, version, '-windows-x64.zip'),
          windowsSetup: pickAsset(r.assets, version, '-windows-x64-setup.exe'),
          linuxAppImage: pickAsset(r.assets, version, '-linux-x86_64.AppImage'),
          linuxTarGz: pickAsset(r.assets, version, '-linux-x86_64.tar.gz'),
        };
        attachCdnUrls(item, r2Latest);
        attachCdnUrls(item, r2Candidate);
        return item;
      });
  } catch (err) {
    // Fail the build rather than redeploy stale cached releases as current channels.
    // Cloudflare keeps serving the last successful deployment.
    throw new Error(`Cannot determine current release channels: ${err.message}`, { cause: err });
  }

  if (!Array.isArray(normalized)) throw new Error('Invalid static releases');
  normalized = normalized.filter((r) => r && r.tag === `v${r.version}`);
  await Promise.all(normalized.map((item) => attachR2AssetsIfMirrored(item)));

  const ordered = publishedReleases(normalized.map((r) => ({ ...r, tag_name: r.tag, draft: false, prerelease: r.isCandidate })));
  const { stable, rc } = selectChannels(ordered);
  const publishedTags = new Set(ordered.map((r) => r.tag));
  normalized = ordered.map(({ tag_name, draft, prerelease, ...r }) => ({ ...r, isCandidate: isRcTag(r.tag) }));

  mkdirSync(PUBLIC_UPDATES, { recursive: true });
  for (const [channel, release, r2] of [['stable', stable, r2Latest], ['rc', rc, r2Candidate]]) {
    const manifest = await buildUpdateManifest(release, r2, channel === 'rc', publishedTags);
    for (const filename of CHANNEL_FILES[channel]) {
      const path = resolve(PUBLIC_UPDATES, filename);
      if (manifest) writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
      else rmSync(path, { force: true });
    }
  }

  const sanitized = normalized.map(stripInternalAssetFields);
  writeFileSync(targetPath, JSON.stringify(sanitized, null, 2) + '\n');
  console.log(`[sync-upstream] saved ${sanitized.length} static releases and update manifests`);
}

// Nightly is a separately approved feed. Do not derive it from releases, RC,
// Stable, or the rolling browser bundle; staging manifests are never public.
async function syncNightly() {
  const target = resolve(PUBLIC_UPDATES, 'nightly.json');
  let manifest = null;
  try {
    const res = await fetch(`${R2_PUBLIC_URL}/updates/nightly.json`, { redirect: 'error', headers: { 'User-Agent': 'flowie-site-builder' } });
    if (res.ok) manifest = validateNightlyManifest(await res.json(), R2_PUBLIC_URL);
    if (manifest) {
      const complete = await Promise.all(Object.values(manifest.assets).map(async (asset) => {
        const probe = await fetch(asset.url, { method: 'HEAD', redirect: 'error', headers: { 'User-Agent': 'flowie-site-builder' } });
        const length = probe.headers.get('Content-Length');
        return probe.ok && (length === null || Number(length) === asset.size);
      }));
      if (!complete.every(Boolean)) manifest = null;
    }
  } catch { manifest = null; }
  if (!manifest) {
    rmSync(target, { force: true });
    console.log('[sync-upstream] Nightly feed missing or invalid; Nightly remains unavailable');
    return;
  }
  writeFileSync(target, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`[sync-upstream] accepted approved Nightly ${manifest.version}`);
}

async function syncWebApp() {
  const localWebDist = LOCAL_REPO ? resolve(LOCAL_REPO, 'web/dist') : null;
  if (localWebDist && existsSync(resolve(localWebDist, 'index.html'))) {
    rmSync(PUBLIC_APP, { recursive: true, force: true });
    mkdirSync(PUBLIC_APP, { recursive: true });
    cpSync(localWebDist, PUBLIC_APP, { recursive: true });
    console.log(`[sync-upstream] copied browser app from ${localWebDist}`);
    return;
  }

  if (existsSync(resolve(PUBLIC_APP, 'index.html')) && !existsSync(resolve(PUBLIC_APP, '.placeholder'))) {
    console.log('[sync-upstream] keeping existing public/app build');
    return;
  }

  const tarballUrls = [
    process.env.FLOWIE_WEB_DIST_URL,
    `https://github.com/${REPO}/releases/download/web-preview/flowie-web-dist.tar.gz`,
    'https://media.flowie.org/flowie-web-dist.tar.gz',
  ].filter(Boolean);

  for (const tarballUrl of tarballUrls) {
    try {
      const res = await fetch(tarballUrl, { headers: { 'User-Agent': 'flowie-site-builder' }, redirect: 'follow' });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const archive = resolve(UPSTREAM_OUT, 'flowie-web-dist.tar.gz');
        writeFileSync(archive, buf);
        rmSync(PUBLIC_APP, { recursive: true, force: true });
        mkdirSync(PUBLIC_APP, { recursive: true });
        execFileSync('tar', ['-xzf', archive, '-C', PUBLIC_APP]);
        console.log(`[sync-upstream] unpacked browser app from ${tarballUrl}`);
        return;
      }
    } catch (err) {
      console.warn(`[sync-upstream] web-preview fetch failed for ${tarballUrl} (${err.message})`);
    }
  }

  console.warn('[sync-upstream] web-preview tarball unavailable; writing fallback /app/ page');
  mkdirSync(PUBLIC_APP, { recursive: true });
  writeFileSync(resolve(PUBLIC_APP, '.placeholder'), '');
  writeFileSync(
    resolve(PUBLIC_APP, 'index.html'),
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Flowie Browser Preview</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { font: 16px/1.6 -apple-system, BlinkMacSystemFont, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #0b0b0f; color: #f4f4f6; text-align: center; padding: 24px; }
    a { color: #8ea2ff; }
  </style>
</head>
<body>
  <main>
    <h1>Flowie Browser Preview</h1>
    <p>The WebAssembly bundle is updating. Meanwhile, <a href="/download/">download Flowie for desktop or iOS</a>.</p>
  </main>
</body>
</html>\n`
  );
}

async function syncBenchmarks() {
  const relPath = 'docs/dev/benchmarks.json';
  const targetPath = resolve(GENERATED_DIR, 'benchmarks.json');
  const localPath = LOCAL_REPO ? resolve(LOCAL_REPO, relPath) : null;

  if (localPath && existsSync(localPath)) {
    const parsed = JSON.parse(readFileSync(localPath, 'utf8'));
    if (!parsed || !Array.isArray(parsed.releases) || parsed.releases.length === 0) {
      throw new Error(`Invalid benchmark store at ${localPath}`);
    }
    writeFileSync(targetPath, JSON.stringify(parsed, null, 2) + '\n');
    console.log(
      `[sync-upstream] copied ${parsed.releases.length} benchmark snapshots from ${localPath}`
    );
    return;
  }

  const rawUrl = `https://raw.githubusercontent.com/${REPO}/main/${relPath}`;
  try {
    const content = await fetchText(rawUrl);
    const parsed = JSON.parse(content);
    if (!parsed || !Array.isArray(parsed.releases) || parsed.releases.length === 0) {
      throw new Error(`Invalid benchmark store from ${rawUrl}`);
    }
    writeFileSync(targetPath, JSON.stringify(parsed, null, 2) + '\n');
    console.log(
      `[sync-upstream] fetched ${parsed.releases.length} benchmark snapshots from ${rawUrl}`
    );
  } catch (err) {
    if (existsSync(targetPath)) {
      console.warn(
        `[sync-upstream] benchmarks fetch unavailable (${err.message}); using committed src/generated/benchmarks.json`
      );
      return;
    }
    throw err;
  }
}

await syncChangelogs();
await syncReleasesStatic();
await syncNightly();
await syncBenchmarks();
await syncWebApp();
