import { execFileSync } from 'node:child_process';

export function encodeMp4({ raw, startSec, out, crf }) {
  execFileSync('ffmpeg', [
    '-y',
    '-v', 'error',
    '-ss', String(startSec),
    '-i', raw,
    '-c:v', 'libx264',
    '-preset', 'medium',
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
