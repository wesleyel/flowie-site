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

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const UPSTREAM_OUT = resolve(ROOT, '.upstream');
const GENERATED_DIR = resolve(ROOT, 'src/generated');
const PUBLIC_APP = resolve(ROOT, 'public/app');
const REPO = process.env.FLOWIE_GITHUB_REPO || 'wesleyel/flowie';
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

function pickAsset(assets, suffix) {
  const hit = (assets || []).find(
    (a) => a && typeof a.name === 'string' && a.name.endsWith(suffix) && !a.name.includes('.sha256')
  );
  return hit ? { name: hit.name, url: hit.browser_download_url, size: hit.size ?? 0 } : null;
}

async function syncReleasesStatic() {
  const targetPath = resolve(GENERATED_DIR, 'releases.json');
  try {
    const all = [];
    for (let page = 1; page <= 3; page++) {
      const res = await fetch(
        `https://api.github.com/repos/${REPO}/releases?per_page=100&page=${page}`,
        { headers }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const batch = await res.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      all.push(...batch);
      if (batch.length < 100) break;
    }

    const normalized = all
      .filter((r) => r && !r.draft && /^v\d+\.\d+\.\d+/.test(String(r.tag_name || '')))
      .map((r) => {
        const version = String(r.tag_name || '').replace(/^v/, '');
        const isCandidate = Boolean(r.prerelease || /-rc\.\d+$/i.test(r.tag_name || ''));
        return {
          tag: r.tag_name,
          version,
          date: String(r.published_at || '').slice(0, 10),
          url: r.html_url,
          isCandidate,
          macosZip: pickAsset(r.assets, '-macos.zip'),
          windowsZip: pickAsset(r.assets, '-windows-x64.zip'),
          linuxAppImage: pickAsset(r.assets, '-linux-x86_64.AppImage'),
          linuxTarGz: pickAsset(r.assets, '-linux-x86_64.tar.gz'),
        };
      });

    writeFileSync(targetPath, JSON.stringify(normalized, null, 2) + '\n');
    console.log(`[sync-upstream] saved ${normalized.length} static releases to src/generated/releases.json`);
    return;
  } catch (err) {
    if (existsSync(targetPath)) {
      console.warn(`[sync-upstream] releases API unavailable (${err.message}); using committed src/generated/releases.json`);
      return;
    }
    console.warn(`[sync-upstream] releases API unavailable (${err.message}); writing empty src/generated/releases.json`);
    writeFileSync(targetPath, '[]\n');
  }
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
await syncBenchmarks();
await syncWebApp();
