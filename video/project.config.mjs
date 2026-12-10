// Project-wide studio settings. Copy lives in locales/*.json, scenes in src/scenes/*.mjs.
export default {
  // 16:9 Studio Stage viewport
  stageWidth: 1440,
  stageHeight: 810,
  // Centered Flowie app window inside the stage
  appWidth: 1160,
  appHeight: 672,
  appTop: 94,
  typeDelayMs: 26,
  theme: 'light', // initial theme: 'light' | 'dark'
  locales: ['en', 'zh-CN'],
  defaultLocale: 'zh-CN',
  outputName: 'flowie-promo.mp4',
  crf: 18,
};
