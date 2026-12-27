#!/usr/bin/env node
// Mirrors the latest stable and candidate Flowie desktop releases from GitHub Releases
// to Cloudflare R2 (`media.flowie.org`) and publishes `updates/latest.json` and
// `updates/candidate.json` for in-app auto-updates and /download/.
//
// Requires CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in the environment.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const REPO = process.env.FLOWIE_GITHUB_REPO || 'wesleyel/flowie';
const BUCKET = process.env.FLOWIE_R2_BUCKET || 'flowie-media';
const PUBLIC_URL = (process.env.FLOWIE_R2_PUBLIC_URL || 'https://media.flowie.org').replace(/\/+$/, '');
const SITE_URL = (process.env.FLOWIE_SITE_URL || 'https://flowie.org').replace(/\/+$/, '');
const LOCAL_REPO_ENV = process.env.FLOWIE_REPO || process.env.FLOWIE_UPSTREAM_DIR;
const LOCAL_REPO = LOCAL_REPO_ENV ? resolve(LOCAL_REPO_ENV) : null;

const ASSETS = [
  ['macos_arm64', '-macos-arm64.dmg', 'application/x-apple-diskimage'],
  ['macos_x64', '-macos-x64.dmg', 'application/x-apple-diskimage'],
  ['macos', '-macos.zip', 'application/zip'],
  ['windows_x64', '-windows-x64.zip', 'application/zip'],
  ['windows_x64_setup', '-windows-x64-setup.exe', 'application/vnd.microsoft.portable-executable'],
  ['linux_appimage', '-linux-x86_64.AppImage', 'application/octet-stream'],
  ['linux_tar_gz', '-linux-x86_64.tar.gz', 'application/gzip'],
];

function parseSha256Sums(text) {
  const map = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.trim().match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
    if (m) {
      map.set(m[2].trim(), m[1].toLowerCase());
    }
  }
  return map;
}

const ghHeaders = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'flowie-site-r2-sync',
};
if (process.env.GITHUB_TOKEN) {
  ghHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

async function fetchJson(url, headers = { 'User-Agent': 'flowie-site-r2-sync' }) {
  const res = await fetch(url, { headers, redirect: 'follow' });
  if (!res.ok) return null;
  return await res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'flowie-site-r2-sync' }, redirect: 'follow' });
  if (!res.ok) return '';
  return await res.text();
}

async function loadChangelog(file) {
  const localPath = LOCAL_REPO ? resolve(LOCAL_REPO, file) : null;
  if (localPath && existsSync(localPath)) {
    return readFileSync(localPath, 'utf8');
  }
  return await fetchText(`https://raw.githubusercontent.com/${REPO}/main/${file}`);
}

function extractChangelogSection(md, version) {
  if (!md) return '';
  const prefix = `## [${version}]`;
  let found = false;
  const lines = [];
  for (const line of md.split(/\r?\n/)) {
    if (line.startsWith('## [')) {
      if (found) break;
      if (line.startsWith(prefix)) {
        found = true;
        continue;
      }
    }
    if (!found) continue;
    if (line.startsWith('[') && line.includes(']: ')) continue;
    lines.push(line);
  }
  return lines.join('\n').trim();
}

function parseSemverParts(v) {
  const m = String(v || '')
    .trim()
    .replace(/^v/, '')
    .match(/^(\d+)\.(\d+)\.(\d+)(?:-rc\.(\d+))?$/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] ? Number(m[4]) : Infinity];
}

function compareSemver(a, b) {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 4; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

function parseAllSections(md) {
  const out = new Map();
  if (!md) return out;
  let cur = null;
  for (const line of md.split(/\r?\n/)) {
    if (line.startsWith('## [')) {
      const m = line.match(/^## \[([^\]]+)\](?:\s*-\s*(.+))?/);
      if (m && m[1] !== 'Unreleased') {
        cur = { version: m[1].trim(), date: (m[2] || '').trim(), lines: [] };
        out.set(cur.version, cur);
        continue;
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    if (line.startsWith('[') && line.includes(']: ')) continue;
    cur.lines.push(line);
  }
  return out;
}

function buildChangelogHistory(changelogEn, changelogZh, targetVersion, includePrereleases) {
  const enMap = parseAllSections(changelogEn);
  const zhMap = parseAllSections(changelogZh);
  const entries = [];
  for (const [version, sec] of enMap) {
    if (!parseSemverParts(version)) continue;
    const isPre = version.includes('-');
    if (!includePrereleases && isPre) continue;
    if (compareSemver(version, targetVersion) > 0) continue;
    const en = sec.lines.join('\n').trim();
    const zh = zhMap.get(version)?.lines.join('\n').trim() || '';
    if (!en && !zh) continue;
    entries.push({
      version,
      date: sec.date,
      prerelease: isPre,
      notes: { en, 'zh-CN': zh },
    });
  }
  entries.sort((a, b) => compareSemver(b.version, a.version));
  return entries.slice(0, 25);
}

async function sleep(ms) {
  await new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function fetchWithRetry(url, options = {}, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, options);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastErr = new Error(`HTTP ${res.status} for ${url}`);
    } catch (err) {
      lastErr = err;
    }
    if (i < attempts) await sleep(1500 * i);
  }
  throw lastErr;
}

const USE_OAUTH = process.env.FLOWIE_R2_USE_OAUTH === '1' || process.argv.includes('--use-oauth');
const R2_API_TOKEN = process.env.CLOUDFLARE_R2_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN || '';

async function r2Put(key, filePath, contentType, cacheControl, attempts = 3) {
  const target = `${BUCKET}/${key.replace(/^\/+/, '')}`;
  const env = { ...process.env };
  if (USE_OAUTH) {
    delete env.CLOUDFLARE_API_TOKEN;
  } else if (R2_API_TOKEN) {
    env.CLOUDFLARE_API_TOKEN = R2_API_TOKEN;
  }
  const args = [
    '--yes',
    'wrangler@4',
    'r2',
    'object',
    'put',
    target,
    '--file',
    filePath,
    '--content-type',
    contentType,
    '--cache-control',
    cacheControl,
    '--remote',
  ];
  for (let i = 1; i <= attempts; i++) {
    console.log(`[sync-r2] uploading ${key} -> r2://${target}${i > 1 ? ` (attempt ${i}/${attempts})` : ''}`);
    try {
      execFileSync('npx', args, { stdio: 'inherit', env });
      return;
    } catch (err) {
      if (i >= attempts) throw err;
      await sleep(2000 * i);
    }
  }
}

async function mirrorRelease(
  release,
  changelogEn,
  changelogZh,
  workdir,
  { isLatestStable = false, skipExistingAssets = false } = {}
) {
  const tag = release.tag_name;
  const version = tag.replace(/^v/, '');
  const isCandidate = Boolean(release.prerelease || /-rc\.\d+$/i.test(tag));
  const date = String(release.published_at || '').slice(0, 10);

  const assetsMeta = {};
  const downloaded = [];
  const sumsAsset = (release.assets || []).find((a) => a && a.name === 'SHA256SUMS.txt');
  const sumsText = sumsAsset ? await fetchText(sumsAsset.browser_download_url) : '';
  const upstreamSums = parseSha256Sums(sumsText);

  for (const [key, suffix, contentType] of ASSETS) {
    const asset = (release.assets || []).find(
      (a) => a && typeof a.name === 'string' && a.name.endsWith(suffix) && !a.name.includes('.sha256')
    );
    if (!asset) {
      continue;
    }
    const r2Key = `releases/${tag}/${asset.name}`;
    if (skipExistingAssets && (await urlExists(`${PUBLIC_URL}/${r2Key}`))) {
      console.log(`[sync-r2] ${r2Key} already in R2, skipping`);
      continue;
    }
    const shaAsset = (release.assets || []).find((a) => a && a.name === `${asset.name}.sha256`);

    console.log(`[sync-r2] downloading ${asset.name} (${tag})...`);
    const res = await fetchWithRetry(asset.browser_download_url, {
      headers: { 'User-Agent': 'flowie-site-r2-sync' },
      redirect: 'follow',
    });
    if (!res.ok) {
      throw new Error(`Failed to download ${asset.browser_download_url}: HTTP ${res.status}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const digest = createHash('sha256').update(buf).digest('hex');

    let shaText = null;
    const expectedFromSums = upstreamSums.get(asset.name);
    if (expectedFromSums) {
      if (expectedFromSums !== digest) {
        throw new Error(`SHA-256 mismatch for ${asset.name}: expected ${expectedFromSums}, got ${digest}`);
      }
    } else if (shaAsset) {
      const upstreamShaText = (await fetchText(shaAsset.browser_download_url)).trim();
      const upstreamToken = upstreamShaText.split(/\s+/)[0]?.toLowerCase() || '';
      if (/^[a-f0-9]{64}$/.test(upstreamToken)) {
        if (upstreamToken !== digest) {
          throw new Error(`SHA-256 mismatch for ${asset.name}: expected ${upstreamToken}, got ${digest}`);
        }
        shaText = `${upstreamShaText}\n`;
      }
    }

    const filePath = join(workdir, asset.name);
    writeFileSync(filePath, buf);
    let shaPath = null;
    if (shaText) {
      shaPath = join(workdir, `${asset.name}.sha256`);
      writeFileSync(shaPath, shaText);
    }

    assetsMeta[key] = {
      name: asset.name,
      url: `${PUBLIC_URL}/${r2Key}`,
      github_url: asset.browser_download_url,
      sha256: digest,
      size: buf.length,
    };
    downloaded.push({ suffix, contentType, filePath, shaPath, r2Key });
  }

  for (const item of downloaded) {
    await r2Put(item.r2Key, item.filePath, item.contentType, 'public, max-age=31536000, immutable');
    if (item.shaPath) {
      await r2Put(`${item.r2Key}.sha256`, item.shaPath, 'text/plain; charset=utf-8', 'public, max-age=31536000, immutable');
      rmSync(item.shaPath, { force: true });
    }
    if (isLatestStable) {
      await r2Put(`releases/latest/Flowie${item.suffix}`, item.filePath, item.contentType, 'public, max-age=300, s-maxage=300');
    }
    rmSync(item.filePath, { force: true });
  }

  if (sumsText && downloaded.length > 0) {
    const sumsPath = join(workdir, 'SHA256SUMS.txt');
    writeFileSync(sumsPath, sumsText.endsWith('\n') ? sumsText : `${sumsText}\n`);
    await r2Put(`releases/${tag}/SHA256SUMS.txt`, sumsPath, 'text/plain; charset=utf-8', 'public, max-age=31536000, immutable');
    if (isLatestStable) {
      await r2Put('releases/latest/SHA256SUMS.txt', sumsPath, 'text/plain; charset=utf-8', 'public, max-age=300, s-maxage=300');
    }
    rmSync(sumsPath, { force: true });
  }

  const manifest = {
    version,
    tag,
    date,
    prerelease: isCandidate,
    url: `${SITE_URL}/changelog/#${tag}`,
    notes: {
      en: extractChangelogSection(changelogEn, version),
      'zh-CN': extractChangelogSection(changelogZh, version),
    },
    history: buildChangelogHistory(changelogEn, changelogZh, version, isCandidate),
    assets: assetsMeta,
  };
  const manifestPath = join(workdir, `manifest-${tag}.json`);
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  return manifestPath;
}

async function urlExists(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', headers: { 'User-Agent': 'flowie-site-r2-sync' }, redirect: 'follow' });
    return res.ok;
  } catch {
    return false;
  }
}

async function releaseAlreadyMirrored(release) {
  const tag = release.tag_name;
  const urls = [];
  for (const [, suffix] of ASSETS) {
    const asset = (release.assets || []).find(
      (a) => a && typeof a.name === 'string' && a.name.endsWith(suffix) && !a.name.includes('.sha256')
    );
    if (asset) {
      urls.push(`${PUBLIC_URL}/releases/${tag}/${asset.name}`);
    }
  }
  if (urls.length === 0) return true;
  const results = await Promise.all(urls.map((u) => urlExists(u)));
  return results.every(Boolean);
}

async function main() {
  if (!R2_API_TOKEN && !USE_OAUTH) {
    console.log('[sync-r2] CLOUDFLARE_API_TOKEN not set; skipping R2 mirror.');
    return;
  }

  const releases = await fetchJson(`https://api.github.com/repos/${REPO}/releases?per_page=100`, ghHeaders);
  if (!Array.isArray(releases)) {
    throw new Error('Failed to list GitHub releases');
  }

  const valid = releases.filter((r) => r && !r.draft && /^v\d+\.\d+\.\d+/.test(String(r.tag_name || '')));
  const latestAny = valid[0] || null;
  const latestStable =
    valid.find((r) => !r.prerelease && !/-rc\.\d+$/i.test(String(r.tag_name || ''))) || null;

  const stableTag = latestStable?.tag_name || null;
  const anyTag = latestAny?.tag_name || null;

  const [r2Latest, r2Candidate, changelogEn, changelogZh] = await Promise.all([
    fetchJson(`${PUBLIC_URL}/updates/latest.json`),
    fetchJson(`${PUBLIC_URL}/updates/candidate.json`),
    loadChangelog('CHANGELOG.md'),
    loadChangelog('CHANGELOG.zh-CN.md'),
  ]);

  const workdir = join(tmpdir(), `flowie-r2-${Date.now()}`);
  mkdirSync(workdir, { recursive: true });
  try {
    const mirrored = new Map();

    const needsLatest =
      Boolean(latestStable) &&
      (r2Latest?.tag !== stableTag || !Array.isArray(r2Latest?.history) || r2Latest.history.length === 0);
    if (latestStable && needsLatest) {
      const manifestPath = await mirrorRelease(latestStable, changelogEn, changelogZh, workdir, {
        isLatestStable: true,
      });
      await r2Put('updates/latest.json', manifestPath, 'application/json; charset=utf-8', 'public, max-age=60, s-maxage=60');
      mirrored.set(stableTag, manifestPath);
    } else if (latestStable) {
      console.log(`[sync-r2] updates/latest.json already at ${stableTag}`);
    }

    const needsCandidate =
      Boolean(latestAny) &&
      (r2Candidate?.tag !== anyTag || !Array.isArray(r2Candidate?.history) || r2Candidate.history.length === 0);
    if (latestAny && needsCandidate) {
      let manifestPath = mirrored.get(anyTag);
      if (!manifestPath) {
        manifestPath = await mirrorRelease(latestAny, changelogEn, changelogZh, workdir, {
          isLatestStable: false,
        });
      }
      await r2Put('updates/candidate.json', manifestPath, 'application/json; charset=utf-8', 'public, max-age=60, s-maxage=60');
      mirrored.set(anyTag, manifestPath);
    } else if (latestAny) {
      console.log(`[sync-r2] updates/candidate.json already at ${anyTag}`);
    }

    // Backfill older releases not yet mirrored in R2 so historical download links also use CDN.
    const checkList = valid.filter((r) => !mirrored.has(r.tag_name));
    const existsFlags = await Promise.all(checkList.map((r) => releaseAlreadyMirrored(r)));
    for (let i = 0; i < checkList.length; i++) {
      if (existsFlags[i]) continue;
      const rel = checkList[i];
      console.log(`[sync-r2] backfilling ${rel.tag_name} to R2...`);
      await mirrorRelease(rel, changelogEn, changelogZh, workdir, {
        isLatestStable: false,
        skipExistingAssets: true,
      });
    }
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
}

await main();
