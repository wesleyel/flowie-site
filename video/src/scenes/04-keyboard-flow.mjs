// Act 4: Quick Jump (⌘K) and Command Palette (⌘⇧K).
export default {
  id: 'keyboard',
  async run(ctx) {
    const { t, page, wait, press, typeFast, scroll, clearSelection } = ctx;

    // 1. Quick Jump back to the main hero page
    await ctx.setChapter(3, t.chapters.keyboard.eyebrow, t.captions.keyJump);
    await press('Meta+k', ['⌘', 'K'], t.keys.jump, 1100);
    await wait(650);
    await typeFast(t.typed.jumpQuery, 35);
    await wait(500);
    await page.keyboard.press('Enter');
    await wait(320);
    await clearSelection();
    await scroll(-1400);

    // 2. Command Palette with shortcuts and live toggles
    await ctx.caption(t.captions.keyPalette);
    await press('Meta+Shift+k', ['⌘', '⇧', 'K'], t.keys.palette, 1200);
    await wait(1550);
    await page.keyboard.press('Escape');
    await wait(260);
  },
};
