import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { compareSemver, parseSemverParts, publishedReleases, selectChannels, validateNightlyManifest } from '../scripts/release-channels.mjs';

function release(tag, extra = {}) {
  const name = 'Flowie-' + tag.slice(1) + '-windows-x64.zip';
  return { tag_name: tag, draft: false, prerelease: tag.includes('-rc.'), published_at: '2026-12-01', assets: [
    { name, browser_download_url: 'https://assets.test/' + name, size: 4 },
    { name: 'SHA256SUMS.txt', browser_download_url: 'https://assets.test/sums/' + tag },
  ], ...extra };
}

test('version ordering, malformed flags, drafts, and no stable fallback', () => {
  assert(compareSemver('1.2.0-rc.10', '1.2.0-rc.2') > 0);
  assert(compareSemver('1.2.0', '1.2.0-rc.10') > 0);
  assert(compareSemver('1.10.0', '1.9.99') > 0);
  for (const v of ['1.2', '1.2.3-foo', '1.2.3.4', '1.02.3', 'v1.2.3-rc.01']) assert.equal(parseSemverParts(v), null);
  const items = [release('v1.3.0-rc.2'), release('v1.1.0'), release('v1.3.0-rc.10'), release('v9.0.0', { draft: true }), release('v8.0.0', { prerelease: true }), release('v7.0.0-nightly.1'), release('v1.2.0')];
  assert.deepEqual(publishedReleases(items).map((r) => r.tag_name), ['v1.3.0-rc.10', 'v1.3.0-rc.2', 'v1.2.0', 'v1.1.0']);
  assert.equal(selectChannels(items).stable.tag_name, 'v1.2.0');
  assert.equal(selectChannels(items).rc.tag_name, 'v1.3.0-rc.10');
  assert.deepEqual(selectChannels([release('v2.0.0-rc.1', { prerelease: false })]), { stable: null, rc: null });
  assert.equal(selectChannels([release('v1.3.0'), release('v1.3.0-rc.10')]).rc.tag_name, 'v1.3.0');
});

const versions = ['1.3.0', '1.3.0-rc.10', '1.3.0-rc.2', '1.2.0', '1.1.0'];
const changelog = '## [Unreleased]\n\n- private\n' + versions.map((v) => '## [' + v + '] - 2026-12-01\n\n- notes ' + v + '\n\n').join('');
const digest = createHash('sha256').update('data').digest('hex');

function nightlyFixture() {
  const version = '1.4.0-nightly.20270102.123.2';
  const suffixes = {
    macos_arm64: '-macos-arm64.dmg', macos_x64: '-macos-x64.dmg',
    windows_x64: '-windows-x64.zip', windows_x64_setup: '-windows-x64-setup.exe',
    linux_appimage: '-linux-x86_64.AppImage', linux_tar_gz: '-linux-x86_64.tar.gz',
  };
  const assets = Object.fromEntries(Object.entries(suffixes).map(([key, suffix]) => {
    const name = 'Flowie-' + version + suffix;
    return [key, { name, url: 'https://cdn.test/nightly/' + version + '/' + name, size: 4, sha256: digest }];
  }));
  return { version, channel: 'nightly', published: true, prerelease: true, source: 'main', commit: 'a'.repeat(40),
    run_number: 123, run_attempt: 2, assets };
}

test('Nightly manifest requires approval, exact version and complete isolated assets', () => {
  const raw = nightlyFixture();
  assert.equal(validateNightlyManifest(raw, 'https://cdn.test').version, raw.version);
  const malformed = [
    { ...raw, published: false },
    { ...raw, prerelease: false },
    { ...raw, source: 'feature' },
    { ...raw, channel: 'rc' },
    { ...raw, version: '1.4.0-rc.1' },
    { ...raw, version: '1.4.0-nightly.20270231.123.2' },
    { ...raw, run_number: 124 },
    { ...raw, run_attempt: 1 },
    { ...raw, commit: 'abc' },
    { ...raw, tag: 'v1.4.0' },
    { ...raw, assets: {} },
    { ...raw, assets: { ...raw.assets, windows_x64: { ...raw.assets.windows_x64, url: 'https://bad.test/nightly/' } } },
    { ...raw, assets: { ...raw.assets, windows_x64: { ...raw.assets.windows_x64, url: 'https://cdn.test/releases/v1.4.0/Flowie.zip' } } },
    { ...raw, assets: { ...raw.assets, windows_x64: { ...raw.assets.windows_x64, sha256: 'bad' } } },
    { ...raw, assets: { ...raw.assets, windows_x64: { ...raw.assets.windows_x64, size: 0 } } },
  ];
  for (const invalid of malformed) assert.equal(validateNightlyManifest(invalid, 'https://cdn.test'), null);
  assert.equal(validateNightlyManifest(raw, 'http://cdn.test'), null);
});

function runSync(tags, action, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'flowie-channel-test-'));
  try {
    const scriptDir = fileURLToPath(new URL('../scripts/', import.meta.url));
    cpSync(scriptDir, join(dir, 'scripts'), { recursive: true });
    mkdirSync(join(dir, 'upstream', 'docs', 'dev'), { recursive: true });
    mkdirSync(join(dir, 'upstream', 'web', 'dist'), { recursive: true });
    mkdirSync(join(dir, 'bin'));
    for (const name of ['CHANGELOG.md', 'CHANGELOG.zh-CN.md']) writeFileSync(join(dir, 'upstream', name), changelog);
    writeFileSync(join(dir, 'upstream', 'todo.txt'), '');
    writeFileSync(join(dir, 'upstream', 'web', 'dist', 'index.html'), '<!doctype html>');
    writeFileSync(join(dir, 'upstream', 'docs', 'dev', 'benchmarks.json'), '{"releases":[{}]}');
    writeFileSync(join(dir, 'fixtures.json'), JSON.stringify(tags.map((tag) => release(tag))));
    if (options.nightly) writeFileSync(join(dir, 'nightly-fixture.json'), JSON.stringify(options.nightly));
    if (options.previousNightly) {
      mkdirSync(join(dir, 'public', 'updates'), { recursive: true });
      writeFileSync(join(dir, 'public', 'updates', 'nightly.json'), JSON.stringify(nightlyFixture()));
    }
    writeFileSync(join(dir, 'fetch.mjs'), `
      import { readFileSync } from 'node:fs';
      const releases = JSON.parse(readFileSync(process.env.FIXTURES, 'utf8'));
      globalThis.fetch = async (url, options = {}) => {
        const u = String(url);
        if (u.startsWith('https://api.github.com/')) return process.env.API_FAILURE === '1' ? new Response(null, { status: 503 }) : Response.json(releases);
        if (process.env.WITHDRAWN_STABLE === '1' && (u.endsWith('/stable.json') || u.endsWith('/latest.json'))) return Response.json({ version: '1.2.0', tag: 'v1.2.0', prerelease: false, assets: {} });
        if (u.endsWith('/updates/nightly.json') && process.env.NIGHTLY_FIXTURE) return Response.json(JSON.parse(readFileSync(process.env.NIGHTLY_FIXTURE, 'utf8')));
        if (u.startsWith('https://cdn.test/nightly/') && options.method === 'HEAD') {
          if (process.env.MISSING_ASSET === '1' && u.endsWith('.AppImage')) return new Response(null, { status: 404 });
          return new Response(null, { headers: { 'Content-Length': '4' } });
        }
        if (u.startsWith('https://assets.test/sums/')) {
          const tag = u.split('/').pop();
          const name = releases.find(r => r.tag_name === tag).assets[0].name;
          return new Response('${digest}  ' + name + '\\n');
        }
        if (u.startsWith('https://assets.test/')) return new Response('data');
        // No CDN files initially; all other network calls fail rather than contact a live service.
        return new Response(null, { status: 404 });
      };
    `);
    // The R2 CLI is replaced by a local recorder. No live upload is possible.
    const fakeNpx = join(dir, 'bin', 'npx');
    writeFileSync(fakeNpx, '#!/usr/bin/env node\n' +
      "const {copyFileSync,mkdirSync}=require('node:fs'); const {join,dirname}=require('node:path');" +
      "const a=process.argv.slice(2); const output=join(process.env.UPLOAD_OUT,a[5]); mkdirSync(dirname(output),{recursive:true}); copyFileSync(a[a.indexOf('--file')+1],output);\n");
    chmodSync(fakeNpx, 0o755);
    const env = { ...process.env, FLOWIE_REPO: join(dir, 'upstream'), GITHUB_TOKEN: 'fixture',
      CLOUDFLARE_R2_API_TOKEN: 'fixture', FLOWIE_R2_BUCKET: 'fixture-bucket', FLOWIE_R2_PUBLIC_URL: 'https://cdn.test',
      PATH: join(dir, 'bin') + ':' + process.env.PATH, FIXTURES: join(dir, 'fixtures.json'), UPLOAD_OUT: join(dir, 'uploads'),
      API_FAILURE: options.apiFailure ? '1' : '0', WITHDRAWN_STABLE: options.withdrawnStable ? '1' : '0',
      NIGHTLY_FIXTURE: options.nightly ? join(dir, 'nightly-fixture.json') : '', MISSING_ASSET: options.missingAsset ? '1' : '0' };
    for (const script of ['sync-upstream.mjs', 'sync-r2.mjs']) {
      const result = spawnSync(process.execPath, ['--import', join(dir, 'fetch.mjs'), join(dir, 'scripts', script)], { cwd: dir, env, encoding: 'utf8' });
      if (options.apiFailure) {
        assert.notEqual(result.status, 0, result.stdout + result.stderr);
        assert.match(result.stderr, /Cannot determine current release channels|Failed to list GitHub releases/);
      }
      else assert.equal(result.status, 0, result.stdout + result.stderr);
    }
    action(join(dir, 'public', 'updates'), join(dir, 'uploads', 'fixture-bucket', 'updates'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function manifest(dir, filename) {
  const raw = readFileSync(join(dir, filename), 'utf8');
  const result = JSON.parse(raw);
  assert.equal(result.assets.windows_x64.sha256, digest);
  return result;
}

for (const [label, tags, stable, rc] of [
  ['new RC, older stable', ['v1.3.0-rc.2', 'v1.2.0', 'v1.3.0-rc.10', 'v1.1.0'], '1.2.0', '1.3.0-rc.10'],
  ['final release becomes newest RC', ['v1.3.0-rc.2', 'v1.3.0', 'v1.3.0-rc.10', 'v1.2.0'], '1.3.0', '1.3.0'],
  ['only RC exists', ['v1.3.0-rc.10'], null, '1.3.0-rc.10'],
]) {
  test('Pages and R2: ' + label, () => {
    runSync(tags, (...dirs) => {
      for (const dir of dirs) {
        if (stable) {
          assert.equal(readFileSync(join(dir, 'stable.json'), 'utf8'), readFileSync(join(dir, 'latest.json'), 'utf8'));
          const latest = manifest(dir, 'stable.json');
          assert.equal(latest.version, stable);
          assert.equal(latest.prerelease, false);
          assert(latest.history.every((h) => !h.prerelease));
        } else {
          assert(!existsSync(join(dir, 'stable.json')));
          assert(!existsSync(join(dir, 'latest.json')));
        }
        assert.equal(readFileSync(join(dir, 'rc.json'), 'utf8'), readFileSync(join(dir, 'candidate.json'), 'utf8'));
        const latestRc = manifest(dir, 'rc.json');
        assert.equal(latestRc.version, rc);
        assert(latestRc.history.some((h) => h.prerelease));
        assert(latestRc.history.every((h) => tags.includes('v' + h.version)));
      }
    });
  });
}

test('API outage fails closed instead of publishing cached data', () => {
  runSync([], (pages, r2) => {
    assert(!existsSync(pages));
    assert(!existsSync(r2));
  }, { apiFailure: true });
});

test('withdrawn stable pointer is retired without serving a RC or older installer', () => {
  runSync(['v1.3.0-rc.10'], (pages, r2) => {
    assert(!existsSync(join(pages, 'stable.json')));
    const stable = readFileSync(join(r2, 'stable.json'), 'utf8');
    assert.equal(stable, readFileSync(join(r2, 'latest.json'), 'utf8'));
    const retired = JSON.parse(stable);
    assert.equal(retired.version, '0.0.0');
    assert.deepEqual(retired.assets, {});
  }, { withdrawnStable: true });
});

test('approved Nightly is independently copied to Pages, never written by the tagged R2 sync', () => {
  runSync(['v1.2.0', 'v1.3.0-rc.10'], (pages, r2) => {
    assert.equal(manifest(pages, 'stable.json').version, '1.2.0');
    assert.equal(manifest(pages, 'rc.json').version, '1.3.0-rc.10');
    assert.equal(manifest(pages, 'nightly.json').version, nightlyFixture().version);
    assert(!existsSync(join(r2, 'nightly.json')));
  }, { nightly: nightlyFixture() });
});

for (const [name, options] of [
  ['missing independent endpoint', {}],
  ['unapproved staging data', { nightly: { ...nightlyFixture(), published: false } }],
  ['incomplete Nightly objects', { nightly: nightlyFixture(), missingAsset: true }],
  ['cross-channel feed', { nightly: { ...nightlyFixture(), channel: 'rc' } }],
]) {
  test('Nightly unavailable: ' + name, () => {
    runSync(['v1.2.0', 'v1.3.0-rc.10'], (pages, r2) => {
      assert(!existsSync(join(pages, 'nightly.json')));
      assert(!existsSync(join(r2, 'nightly.json')));
      assert.equal(manifest(pages, 'stable.json').version, '1.2.0');
      assert.equal(manifest(pages, 'rc.json').version, '1.3.0-rc.10');
    }, { ...options, previousNightly: true });
  });
}
