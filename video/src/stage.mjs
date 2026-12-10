import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serveDist } from './server.mjs';
import { createRecorder } from './recorder.mjs';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Opens the 16:9 Studio Stage hosting Flowie's real web build in a same-origin iframe,
 * seeds the outline & settings off-camera, and returns the Director `ctx`.
 */
export async function openStage({ repo, rootDir, locale, strings, config, rawDir }) {
  const dist = path.join(repo, 'web/dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    throw new Error(`Missing ${dist}; build Flowie web bundle first`);
  }
  const { chromium } = createRequire(path.join(repo, 'web/package.json'))('playwright');
  const srv = await serveDist(dist, config);
  const browser = await chromium.launch({ headless: true });

  const appLeft = Math.round((config.stageWidth - config.appWidth) / 2);
  const appTop = config.appTop;

  const context = await browser.newContext({
    viewport: { width: config.stageWidth, height: config.stageHeight },
    deviceScaleFactor: config.dpr || 2,
    locale: strings.app.browserLocale,
    userAgent: UA,
  });

  const appConfig = {
    language: strings.app.language,
    theme: config.theme,
    light_theme: 'flowie-light',
    dark_theme: 'catppuccin-mocha',
    content_width: 'medium',
    line_spacing: 'normal',
    smooth_scroll: true,
    whats_new_after_updates: false,
    seen_version: '99.0.0',
    sidebar_open: false,
  };
  await context.addInitScript((c) => localStorage.setItem('flowie.config', JSON.stringify(c)), appConfig);

  const page = await context.newPage();
  await page.route('https://**', (r) => r.abort());
  const recorder = await createRecorder({
    context,
    page,
    rawDir,
    width: config.stageWidth,
    height: config.stageHeight,
    dpr: config.dpr || 2,
  });

  await page.goto(`${srv.url}/__stage__.html`, { waitUntil: 'load' });
  const iframeEl = await page.waitForSelector('iframe#app', { timeout: 15000 });
  const frame = await iframeEl.contentFrame();
  if (!frame) throw new Error('App iframe not found');
  await frame.waitForSelector('canvas', { timeout: 25000 });
  await frame.waitForFunction(
    () => typeof window.__flowieInspect === 'function' && JSON.parse(window.__flowieInspect()).nodeCount > 1,
    null,
    { timeout: 25000 }
  );
  await page.waitForTimeout(500);

  const wait = (ms) => page.waitForTimeout(ms);
  const inspect = async () => JSON.parse(await frame.evaluate(() => window.__flowieInspect()));
  const toStage = (x, y) => [appLeft + x, appTop + y];
  let curPt = [appLeft + config.appWidth - 80, appTop + config.appHeight - 80];
  let curVisible = false;

  async function dropFile(name, mime, base64) {
    await frame.evaluate(({ name, mime, base64 }) => {
      const bin = atob(base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const dt = new DataTransfer();
      dt.items.add(new File([arr], name, { type: mime }));
      document.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    }, { name, mime, base64 });
    await wait(280);
  }

  async function zoomHash(id) {
    await frame.evaluate((targetId) => {
      const next = '#' + targetId;
      if (window.location.hash === next) window.location.hash = '#';
      window.location.hash = next;
    }, id);
    await wait(260);
  }

  async function clearSelection() {
    await page.keyboard.press('Escape');
    await wait(60);
    await page.keyboard.press('Escape');
    await wait(90);
  }

  const ctx = {
    page, frame, config, strings, t: strings, wait, inspect, rootDir,
    appLeft, appTop,
    /** Coordinates of the active textarea caret inside the app iframe. */
    async caretBox() {
      return frame.evaluate(() => {
        const ta = document.querySelector('textarea');
        if (!ta) return null;
        const r = ta.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      });
    },
    async setChapter(index, eyebrow, headline) {
      await page.evaluate(({ index, eyebrow, headline }) => window.__stage.setChapter(index, eyebrow, headline), { index, eyebrow, headline });
      await wait(240);
    },
    async caption(text) {
      await page.evaluate((t) => window.__stage.setHeadline(t), text);
      await wait(240);
    },
    async showKeys(keys, label = '', ms = 1050) {
      await page.evaluate(({ keys, label, ms }) => window.__stage.showKeys(keys, label, ms), { keys, label, ms });
    },
    async press(combo, keys, label = '', hold = 1000) {
      if (keys?.length) await ctx.showKeys(keys, label, hold);
      await page.keyboard.press(combo);
    },
    async typeFast(text, delay = config.typeDelayMs) {
      for (const ch of text) {
        if (/^[\x20-\x7e]$/.test(ch)) await page.keyboard.type(ch);
        else await page.keyboard.insertText(ch);
        await wait(delay);
      }
    },
    async paste(text) {
      await page.keyboard.insertText(text);
      await wait(160);
    },
    async focus(prefix) {
      const st = await inspect();
      const target = st.rows.findIndex((r) => r.text.startsWith(prefix));
      if (target < 0) throw new Error(`Row not found: ${prefix}`);
      const editId = st.editTarget ? st.editTarget.split(':').pop() : null;
      let from = st.rows.findIndex((r) => r.id === editId);
      if (from < 0) {
        // Click the first row to enter edit mode cleanly
        const [sx, sy] = toStage(220, 142);
        await page.mouse.click(sx, sy);
        await wait(120);
        const st2 = await inspect();
        const id2 = st2.editTarget ? st2.editTarget.split(':').pop() : null;
        from = Math.max(0, st2.rows.findIndex((r) => r.id === id2));
      }
      const key = target > from ? 'ArrowDown' : 'ArrowUp';
      for (let i = 0; i < Math.abs(target - from); i++) {
        await page.keyboard.press(key);
        await wait(28);
      }
      await wait(140);
    },
    async scroll(deltaY) {
      const [cx, cy] = toStage(config.appWidth / 2, config.appHeight / 2);
      await page.mouse.move(cx, cy);
      await page.mouse.wheel(0, deltaY);
      await wait(260);
    },
    clearSelection,
    zoomHash,
    dropMarkdown: (name, md) => dropFile(name, 'text/markdown', Buffer.from(md, 'utf8').toString('base64')),
    dropSvg: (filePath) => dropFile(path.basename(filePath), 'image/svg+xml', fs.readFileSync(filePath).toString('base64')),
    camera: {
      async zoomTo(appX, appY, scale = 1.2) {
        await page.evaluate(({ x, y, s }) => window.__stage.zoomTo(x, y, s), { x: appX, y: appY, s: scale });
        await wait(420);
      },
      async reset() {
        await page.evaluate(() => window.__stage.resetCamera());
        await wait(420);
      },
    },
    cursor: {
      async moveTo(appX, appY, durationMs = 300) {
        const [tx, ty] = toStage(appX, appY);
        const start = curVisible ? curPt : [tx + 90, ty + 65];
        const steps = Math.max(10, Math.round(durationMs / 16));
        const ctrlX = (start[0] + tx) / 2 - (ty - start[1]) * 0.12;
        const ctrlY = (start[1] + ty) / 2 + (tx - start[0]) * 0.08;
        curVisible = true;
        for (let i = 1; i <= steps; i++) {
          const u = ease(i / steps);
          const x = (1 - u) * (1 - u) * start[0] + 2 * (1 - u) * u * ctrlX + u * u * tx;
          const y = (1 - u) * (1 - u) * start[1] + 2 * (1 - u) * u * ctrlY + u * u * ty;
          curPt = [x, y];
          await page.evaluate(({ x, y }) => window.__stage.setCursor(x, y, true), { x, y });
          await wait(14);
        }
        await page.mouse.move(tx, ty);
      },
      async click(appX, appY) {
        const [tx, ty] = toStage(appX, appY);
        await page.evaluate(({ x, y }) => window.__stage.ripple(x, y), { x: tx, y: ty });
        await page.mouse.click(tx, ty);
        await wait(160);
      },
      async hide() {
        curVisible = false;
        await page.evaluate(([x, y]) => window.__stage.setCursor(x, y, false), curPt);
        await page.mouse.move(10, config.stageHeight - 10);
      },
    },
    async setStageTheme(theme) {
      await page.evaluate((t) => window.__stage.setTheme(t), theme);
    },
    async showOutro(data) {
      await page.evaluate((d) => window.__stage.showOutro(d), data);
    },
    startRecording: () => recorder.start(),
    async close() {
      const rec = await recorder.stop();
      await context.close();
      await browser.close();
      srv.close();
      return rec;
    },
  };

  // ---- Off-camera setup (fast, clean, never recorded) ----
  const [clickX, clickY] = toStage(220, 120);
  await page.mouse.click(clickX, clickY);
  await wait(100);
  await page.keyboard.press('Meta+Shift+Backspace'); // drop bundled tutorial
  await wait(200);

  await ctx.dropMarkdown('seed.md', strings.seed.join('\n') + '\n');
  const seeded = await inspect();
  const findRow = (prefix) => {
    const r = seeded.rows.find((row) => row.text.startsWith(prefix));
    if (!r) throw new Error(`Seeded row missing: ${prefix}`);
    return r;
  };
  const heroPage = findRow(strings.rows.heroPage);
  const launchPage = findRow(strings.rows.launchPage);
  const readingPage = findRow(strings.rows.readingPage);
  ctx.pages = { heroPage, launchPage, readingPage };

  // Add a backlink from Reading & Ideas -> Launch Page so Act 3 backlinks look rich
  await zoomHash(readingPage.id);
  await ctx.dropMarkdown('backlink.md', `- [${launchPage.text}](flowie:${launchPage.id})\n`);

  // Star key pages off-camera so sidebar Starred section is populated
  const colRight = Math.min(config.appWidth, Math.round((config.appWidth + 960) / 2));
  for (const target of [heroPage, launchPage]) {
    await zoomHash(target.id);
    const [sx, sy] = toStage(colRight - 98, 52);
    await page.mouse.click(sx, sy);
    await wait(140);
  }

  // Pre-select Appearance tab in Settings so ⌘, in Act 5 lands directly on the 12-theme wall
  const settingsSidePad = Math.max(16, Math.round((config.appWidth - 1040) / 2));
  await page.keyboard.press('Meta+Comma');
  await wait(240);
  const [ax, ay] = toStage(settingsSidePad + 95, 240);
  await page.mouse.click(ax, ay);
  await wait(180);
  await page.keyboard.press('Escape');
  await wait(180);

  // Open Hero Canvas, create a real Live Mirror of mirrorSrc right beneath it, scroll to top
  await zoomHash(heroPage.id);
  await ctx.focus(strings.rows.mirrorSrc);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await wait(100);
  await page.keyboard.type('/mirror', { delay: 12 });
  await wait(240);
  await page.keyboard.press('Enter');
  await wait(220);
  await page.keyboard.insertText(strings.typed.mirrorQuery);
  await wait(240);
  await page.keyboard.press('Enter');
  await wait(260);

  // Drop our crisp vector SVG chart at the bottom of the first section (right after quoteLine)
  await ctx.focus(strings.rows.quoteLine);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await wait(100);
  await ctx.dropSvg(path.join(rootDir, 'assets/retention-curve.svg'));
  await page.keyboard.insertText(strings.typed.svgCaption);
  await wait(160);

  await clearSelection();
  await ctx.scroll(-1200);
  // Let any off-camera star/import toast fade out before frame 0
  await wait(2200);
  await page.mouse.move(10, config.stageHeight - 10);
  return ctx;
}
