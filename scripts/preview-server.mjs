#!/usr/bin/env node
// Local production preview server (`npm run preview`) that emulates Cloudflare Pages:
//   - Loads `.env` (including `GH_DISSCUSSION_TOKEN`)
//   - Mounts the real Cloudflare Pages Function `functions/api/discussions.js` at `/api/discussions`
//   - Honors `dist/_redirects` and serves static assets from `dist/`

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleDiscussionsRequest } from '../functions/api/discussions.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = resolve(ROOT, 'dist');

const envCandidates = [
  resolve(ROOT, '.env'),
  process.env.FLOWIE_ENV_FILE ? resolve(process.env.FLOWIE_ENV_FILE) : null,
  process.env.FLOWIE_REPO ? resolve(process.env.FLOWIE_REPO, '.env') : null,
].filter(Boolean);
for (const envCandidate of envCandidates) {
  if (existsSync(envCandidate)) {
    try {
      process.loadEnvFile(envCandidate);
      break;
    } catch {}
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pf_meta': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pf_fragment': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

const redirects = new Map();
const redirectsPath = resolve(DIST, '_redirects');
if (existsSync(redirectsPath)) {
  for (const line of readFileSync(redirectsPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const [from, to, code] = t.split(/\s+/);
    if (from && to) redirects.set(from, { to, code: Number(code) || 301 });
  }
}

const port = Number(process.env.PORT || 4321);
const host = process.env.HOST || '127.0.0.1';

const server = createServer(async (req, res) => {
  try {
    const fullUrl = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
    const pathname = decodeURIComponent(fullUrl.pathname);

    if (pathname === '/api/discussions' || pathname === '/api/discussions/') {
      const webReq = new Request(fullUrl.toString(), { method: req.method || 'GET' });
      const webRes = await handleDiscussionsRequest(webReq, process.env);
      res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
      const buf = Buffer.from(await webRes.arrayBuffer());
      res.end(buf);
      return;
    }

    if (redirects.has(pathname)) {
      const r = redirects.get(pathname);
      res.writeHead(r.code, { Location: r.to + fullUrl.search });
      res.end();
      return;
    }

    const safeRel = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
    let target = join(DIST, safeRel);
    if (existsSync(target) && statSync(target).isDirectory()) {
      target = join(target, 'index.html');
    } else if (!existsSync(target) && existsSync(join(target, 'index.html'))) {
      target = join(target, 'index.html');
    }

    if (existsSync(target) && statSync(target).isFile()) {
      const ext = extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(readFileSync(target));
      return;
    }

    const notFound = join(DIST, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(existsSync(notFound) ? readFileSync(notFound) : '404 Not Found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(String(err));
  }
});

server.listen(port, host, () => {
  console.log(`[flowie-site] Cloudflare Pages local preview ready at http://${host}:${port}/`);
});
