#!/usr/bin/env node
// Verifies every internal href/src and #fragment in the built dist/ site,
// taking Cloudflare Pages public/_redirects into account.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(ROOT, 'dist');
const SITE_ORIGIN = 'https://flowie.org';

const redirectFrom = new Set();
const redirectsFile = resolve(DIST, '_redirects');
if (existsSync(redirectsFile)) {
  for (const line of readFileSync(redirectsFile, 'utf8').splitlines?.() ?? readFileSync(redirectsFile, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [src] = trimmed.split(/\s+/);
    if (src && !src.includes('*')) redirectFrom.add(src);
  }
}

function walkHtml(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (full === join(DIST, 'app')) continue; // skip WASM app bundle internals
    const st = statSync(full);
    if (st.isDirectory()) walkHtml(full, out);
    else if (entry.endsWith('.html')) out.push(full);
  }
  return out;
}

function resolveTarget(htmlFile, rawRef) {
  let ref = rawRef.trim();
  if (!ref || /^(mailto:|tel:|javascript:|data:|blob:|\/\/)/i.test(ref)) return null;
  if (/^https?:\/\//i.test(ref)) {
    if (ref.startsWith(SITE_ORIGIN + '/')) ref = ref.slice(SITE_ORIGIN.length);
    else if (ref === SITE_ORIGIN) ref = '/';
    else return null;
  }

  let frag = '';
  const hashIdx = ref.indexOf('#');
  if (hashIdx >= 0) {
    frag = ref.slice(hashIdx + 1);
    ref = ref.slice(0, hashIdx);
  }
  const qIdx = ref.indexOf('?');
  if (qIdx >= 0) ref = ref.slice(0, qIdx);

  if (!ref) {
    return { targetFile: htmlFile, frag };
  }

  let webPath;
  if (ref.startsWith('/')) {
    webPath = normalize(ref);
  } else {
    const relDir = '/' + dirname(htmlFile.slice(DIST.length + 1));
    webPath = normalize(join(relDir === '/.' ? '/' : relDir, ref));
  }

  if (redirectFrom.has(webPath)) return null;
  if (webPath === '/404/' || webPath === '/404') {
    return { targetFile: join(DIST, '404.html'), frag };
  }
  if (webPath === '/zh-cn/404/' || webPath === '/zh-cn/404') {
    const zh404 = existsSync(join(DIST, 'zh-cn/404.html')) ? join(DIST, 'zh-cn/404.html') : join(DIST, '404.html');
    return { targetFile: zh404, frag };
  }

  let candidate = join(DIST, webPath);
  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return { targetFile: candidate, frag };
  }
  if (existsSync(join(candidate, 'index.html'))) {
    return { targetFile: join(candidate, 'index.html'), frag };
  }
  if (existsSync(candidate + '.html')) {
    return { targetFile: candidate + '.html', frag };
  }
  return { missing: webPath, rawRef };
}

const idCache = new Map();
function getIds(file) {
  if (!idCache.has(file)) {
    const html = readFileSync(file, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const ids = new Set();
    for (const m of html.matchAll(/\bid=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g)) {
      ids.add(decodeURIComponent(m[1] ?? m[2] ?? m[3]));
    }
    idCache.set(file, ids);
  }
  return idCache.get(file);
}

let errors = 0;
const files = walkHtml(DIST);
for (const file of files) {
  const html = readFileSync(file, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const relFile = file.slice(DIST.length + 1);
  const refs = new Set();
  for (const m of html.matchAll(/(?<![-\w])(?:href|src)="([^"]*)"/g)) {
    refs.add(m[1].replace(/&#38;|&amp;/g, '&'));
  }
  for (const ref of refs) {
    const res = resolveTarget(file, ref);
    if (!res) continue;
    if (res.missing) {
      console.error(`[check-links] ${relFile}: "${ref}" -> missing ${res.missing}`);
      errors++;
    } else if (res.frag && res.targetFile.endsWith('.html')) {
      const ids = getIds(res.targetFile);
      const decoded = decodeURIComponent(res.frag);
      if (!ids.has(res.frag) && !ids.has(decoded)) {
        console.error(`[check-links] ${relFile}: "${ref}" -> missing #${res.frag} in ${res.targetFile.slice(DIST.length + 1)}`);
        errors++;
      }
    }
  }
}

if (errors > 0) {
  console.error(`[check-links] failed with ${errors} broken link(s).`);
  process.exit(1);
}
console.log(`[check-links] verified ${files.length} HTML pages cleanly.`);
