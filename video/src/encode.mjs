import { execFileSync } from 'node:child_process';

/**
 * Single-pass H.264 High encoder from lossless 2x PNG frame sequence.
 * Supersamples 2880×1620 -> 1440×810 via Lanczos at constant 60fps.
 */
export function encodeMp4({ concatFile, out, width = 1440, height = 810, fps = 60, crf = 17 }) {
  execFileSync('ffmpeg', [
    '-y',
    '-v', 'error',
    '-f', 'concat',
    '-safe', '0',
    '-i', concatFile,
    '-vf', `scale=${width}:${height}:flags=lanczos`,
    '-r', String(fps),
    '-vsync', 'cfr',
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-preset', 'slow',
    '-pix_fmt', 'yuv420p',
    '-crf', String(crf),
    '-movflags', '+faststart',
    out,
  ]);
}

export function encodeGif({ mp4, out, width = 860, fps = 8 }) {
  const vf = `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96:stats_mode=diff[p];[s1][p]paletteuse=dither=none:diff_mode=rectangle`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', mp4, '-vf', vf, out]);
}
