#!/usr/bin/env node
// Usage: FLOWIE_REPO=/path/to/flowie node src/cli.mjs [--locale zh-CN|en] [--scenes hero,structure] [--out dir] [--theme light|dark] [--list]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../project.config.mjs';
import scenes from './scenes/index.mjs';
import { openStage } from './stage.mjs';
import { encodeMp4 } from './encode.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

if (args.includes('--list')) {
  scenes.forEach((s, i) => console.log(String(i + 1).padStart(2, '0'), s.id));
  process.exit(0);
}

const locale = opt('locale', config.defaultLocale);
if (!config.locales.includes(locale)) {
  throw new Error(`Unknown locale ${locale}; expected ${config.locales.join(', ')}`);
}
const repo = process.env.FLOWIE_REPO;
if (!repo) {
  throw new Error('Set FLOWIE_REPO to the flowie repository root (needs web/dist and web/node_modules)');
}
const theme = opt('theme', config.theme);
const only = opt('scenes', '')?.split(',').filter(Boolean);
const picked = only?.length ? scenes.filter((s) => only.includes(s.id)) : scenes;
if (only?.length && picked.length !== only.length) {
  throw new Error(`Unknown scene in --scenes. Available: ${scenes.map((s) => s.id).join(', ')}`);
}

const strings = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales', `${locale}.json`), 'utf8'));
const suffix = (theme === 'dark' ? '-dark' : '') + (only?.length ? `-${only.join('-')}` : '');
const out = path.resolve(opt('out', path.join(ROOT, 'out', locale + suffix)));
const rawDir = path.join(out, 'raw');
fs.mkdirSync(rawDir, { recursive: true });

const stage = await openStage({
  repo: path.resolve(repo),
  rootDir: ROOT,
  locale,
  strings,
  config: { ...config, theme },
  rawDir,
});
await stage.startRecording();
let failed;
try {
  for (const scene of picked) {
    console.log(`[${locale}] act ${scene.id}`);
    await scene.run(stage);
  }
} catch (err) {
  failed = err;
}
const { concatFile, frameCount } = await stage.close();
if (failed) throw failed;
const mp4 = path.join(out, config.outputName);
console.log(`[${locale}] encoding ${frameCount} lossless 2x frames at ${config.fps}fps -> ${mp4}`);
encodeMp4({
  concatFile,
  out: mp4,
  width: config.stageWidth,
  height: config.stageHeight,
  fps: config.fps,
  crf: config.crf,
});
fs.rmSync(rawDir, { recursive: true, force: true });
console.log('wrote', mp4);
