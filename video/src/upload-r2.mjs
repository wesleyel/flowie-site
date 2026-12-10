#!/usr/bin/env node
// Encodes README-ready GIFs from out/{en,zh-CN}/flowie-promo.mp4 and uploads GIF + MP4 to Cloudflare R2.
// Usage: FLOWIE_R2_BUCKET=flowie-media node src/upload-r2.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../project.config.mjs';
import { encodeGif } from './encode.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bucket = process.env.FLOWIE_R2_BUCKET || 'flowie-media';

const targets = [
  { locale: 'en', keyBase: 'demo' },
  { locale: 'zh-CN', keyBase: 'demo-zh' },
];

for (const { locale, keyBase } of targets) {
  const dir = path.join(ROOT, 'out', locale);
  const mp4 = path.join(dir, config.outputName);
  if (!fs.existsSync(mp4)) throw new Error(`Missing ${mp4}; run record:${locale === 'en' ? 'en' : 'zh'} first`);
  const gif = path.join(dir, 'flowie-promo.gif');
  console.log(`[${locale}] encoding ${gif}`);
  encodeGif({ mp4, out: gif });

  for (const [file, key, type] of [
    [gif, `${keyBase}.gif`, 'image/gif'],
    [mp4, `${keyBase}.mp4`, 'video/mp4'],
  ]) {
    console.log(`[${locale}] uploading ${bucket}/${key}`);
    execFileSync('wrangler', [
      'r2', 'object', 'put', `${bucket}/${key}`,
      '--file', file,
      '--content-type', type,
      '--cache-control', 'public, max-age=3600',
      '--remote',
    ], { stdio: 'inherit' });
  }
}
