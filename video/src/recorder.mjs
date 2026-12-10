import fs from 'node:fs';
import path from 'node:path';

/**
 * Lossless 2x Retina screencast recorder using Chrome DevTools Protocol.
 * Captures compositor PNG frames on demand (~60fps during motion, 0 CPU during static holds)
 * with exact timestamps — eliminating Playwright recordVideo's 25fps cap and VP8 double-compression.
 */
export async function createRecorder({ context, page, rawDir, width, height, dpr }) {
  fs.mkdirSync(rawDir, { recursive: true });
  const cdp = await context.newCDPSession(page);
  const frames = [];
  const pendingWrites = [];
  let index = 0;
  let active = false;
  let startWallSec = 0;

  cdp.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
    // Ack immediately so Chromium's compositor keeps pushing at full 60fps
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (!active) return;
    const file = path.join(rawDir, `f_${String(index++).padStart(5, '0')}.png`);
    const ts = typeof metadata?.timestamp === 'number' ? metadata.timestamp : Date.now() / 1000;
    frames.push({ file, ts });
    pendingWrites.push(fs.promises.writeFile(file, Buffer.from(data, 'base64')));
  });

  return {
    async start() {
      startWallSec = Date.now() / 1000;
      // Seed frame 0 synchronously so static opening holds have an immediate lossless frame
      const firstFile = path.join(rawDir, `f_${String(index++).padStart(5, '0')}.png`);
      await page.screenshot({ path: firstFile, type: 'png' });
      frames.push({ file: firstFile, ts: startWallSec });
      active = true;
      await cdp.send('Page.startScreencast', {
        format: 'png',
        maxWidth: width * dpr,
        maxHeight: height * dpr,
        everyNthFrame: 1,
      });
    },
    async stop() {
      active = false;
      const stopWallSec = Date.now() / 1000;
      await cdp.send('Page.stopScreencast').catch(() => {});
      await Promise.all(pendingWrites);
      await cdp.detach().catch(() => {});

      // Normalize timestamps (CDP metadata.timestamp is epoch seconds; clamp monotonic deltas)
      const lines = [];
      for (let i = 0; i < frames.length; i++) {
        const cur = frames[i];
        const nextTs = i + 1 < frames.length ? frames[i + 1].ts : stopWallSec;
        const dur = Math.max(1 / 120, Math.min(10, nextTs - cur.ts));
        lines.push(`file '${cur.file.replace(/'/g, "'\\''")}'`);
        lines.push(`duration ${dur.toFixed(6)}`);
      }
      // Repeat last file as required by ffmpeg concat demuxer
      if (frames.length > 0) {
        const last = frames[frames.length - 1];
        lines.push(`file '${last.file.replace(/'/g, "'\\''")}'`);
      }
      const concatFile = path.join(rawDir, 'concat.txt');
      fs.writeFileSync(concatFile, lines.join('\n') + '\n', 'utf8');
      return { concatFile, frameCount: frames.length };
    },
  };
}
