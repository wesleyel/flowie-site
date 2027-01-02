#!/usr/bin/env node
// Mirrors the newest Stable and RC Flowie desktop releases from GitHub Releases.
// Publishes stable.json/rc.json plus byte-identical latest.json/candidate.json aliases.
// Deliberately does not read or write nightly.json; its approval-gated publisher is independent.
//
// Requires CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in the environment.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { buildChangelogHistory, CHANNEL_FILES, isRcTag, publishedReleases, selectChannels } from './release-channels.mjs';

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
  const isCandidate = isRcTag(tag);
  const date = String(release.published_at || '').slice(0, 10);

  const assetsMeta = {};
  const downloaded = [];
  const sumsAsset = (release.assets || []).find((a) => a && a.name === 'SHA256SUMS.txt');
  const sumsText = sumsAsset ? await fetchText(sumsAsset.browser_download_url) : '';
  const upstreamSums = parseSha256Sums(sumsText);

  for (const [key, suffix, contentType] of ASSETS) {
    const asset = (release.assets || []).find(
      (a) => a && typeof a.name === 'string' && a.name === `Flowie-${tag.slice(1)}${suffix}`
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
    let upstreamVerified = false;
    if (expectedFromSums) {
      if (expectedFromSums !== digest) {
        throw new Error(`SHA-256 mismatch for ${asset.name}: expected ${expectedFromSums}, got ${digest}`);
      }
      upstreamVerified = true;
    } else if (shaAsset) {
      const upstreamShaText = (await fetchText(shaAsset.browser_download_url)).trim();
      const upstreamToken = upstreamShaText.split(/\s+/)[0]?.toLowerCase() || '';
      if (/^[a-f0-9]{64}$/.test(upstreamToken)) {
        if (upstreamToken !== digest) {
          throw new Error(`SHA-256 mismatch for ${asset.name}: expected ${upstreamToken}, got ${digest}`);
        }
        shaText = `${upstreamShaText}\n`;
        upstreamVerified = true;
      }
    }
    // Historical assets may lack SHA files, but a live update feed must be verified.
    const githubDigest = /^sha256:([a-f0-9]{64})$/i.exec(asset.digest || '')?.[1]?.toLowerCase();
    if (githubDigest && githubDigest !== digest) throw new Error(`GitHub digest mismatch for ${asset.name}`);
    if (!skipExistingAssets && !upstreamVerified && !githubDigest) {
      throw new Error(`No upstream SHA-256 for ${asset.name}`);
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
    assets: assetsMeta,
  };
  return manifest;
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
      (a) => a && typeof a.name === 'string' && a.name === `Flowie-${tag.slice(1)}${suffix}`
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

  const releases = [];
  for (let page = 1; ; page++) {
    const batch = await fetchJson(`https://api.github.com/repos/${REPO}/releases?per_page=100&page=${page}`, ghHeaders);
    if (!Array.isArray(batch)) throw new Error('Failed to list GitHub releases');
    releases.push(...batch);
    if (batch.length < 100) break;
  }
  const valid = publishedReleases(releases);
  const publishedTags = new Set(valid.map((r) => r.tag_name));
  const channels = selectChannels(valid);
  const [r2Stable, r2Latest, r2Rc, r2Candidate, changelogEn, changelogZh] = await Promise.all([
    ...[...CHANNEL_FILES.stable, ...CHANNEL_FILES.rc].map((name) => fetchJson(`${PUBLIC_URL}/updates/${name}`)),
    loadChangelog('CHANGELOG.md'),
    loadChangelog('CHANGELOG.zh-CN.md'),
  ]);
  const existing = { stable: [r2Stable, r2Latest], rc: [r2Rc, r2Candidate] };
  const workdir = join(tmpdir(), `flowie-r2-${Date.now()}`);
  mkdirSync(workdir, { recursive: true });
  try {
    const mirrored = new Map();
    for (const [channel, release] of Object.entries(channels)) {
      if (!release) {
        console.log(`[sync-r2] No published ${channel} release; not pointing to another channel.`);
        // If every release in this channel was withdrawn, retire its old pointers safely.
        // Version 0.0.0 with no assets cannot trigger an update in existing clients.
        if (existing[channel].some(Boolean)) {
          const path = join(workdir, `manifest-${channel}.json`);
          writeFileSync(path, JSON.stringify({ version: '0.0.0', prerelease: false, history: [], assets: {} }, null, 2) + '\n');
          for (const filename of CHANNEL_FILES[channel]) {
            await r2Put(`updates/${filename}`, path, 'application/json; charset=utf-8', 'public, max-age=60, s-maxage=60');
          }
        }
        continue;
      }
      const tag = release.tag_name;
      const version = tag.slice(1);
      const history = buildChangelogHistory(changelogEn, changelogZh, version, channel === 'rc', publishedTags);
      const [canonical, alias] = existing[channel];
      const validManifest = (manifest) => manifest?.tag === tag && manifest.version === version &&
        manifest.prerelease === isRcTag(tag) && manifest.assets &&
        JSON.stringify(manifest.history) === JSON.stringify(history) &&
        ASSETS.every(([key, suffix]) => {
          const asset = (release.assets || []).find((a) => a && a.name === `Flowie-${version}${suffix}`);
          if (!asset) return !manifest.assets[key];
          const entry = manifest.assets[key];
          return entry?.name === asset.name && entry.size === asset.size &&
            /^[a-f0-9]{64}$/i.test(entry.sha256) && entry.url === `${PUBLIC_URL}/releases/${tag}/${asset.name}`;
        });
      if (validManifest(canonical) && validManifest(alias) && JSON.stringify(canonical) === JSON.stringify(alias)) {
        console.log(`[sync-r2] ${channel} manifests already at ${tag}`);
        mirrored.set(tag, canonical);
        continue;
      }
      // Upload all versioned assets before publishing either manifest. Reuse assets when
      // RC and Stable point at the same final build, but keep channel histories separate.
      let base = mirrored.get(tag);
      if (!base || (channel === 'stable' && !validManifest(canonical))) {
        base = await mirrorRelease(release, changelogEn, changelogZh, workdir, { isLatestStable: channel === 'stable' });
      }
      mirrored.set(tag, base);
      const manifest = { ...base, history };
      const path = join(workdir, `manifest-${channel}.json`);
      writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
      for (const filename of CHANNEL_FILES[channel]) {
        await r2Put(`updates/${filename}`, path, 'application/json; charset=utf-8', 'public, max-age=60, s-maxage=60');
      }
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
