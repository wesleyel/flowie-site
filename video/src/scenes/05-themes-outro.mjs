// Act 5: 12 Built-in Themes Gallery -> Smooth Dark Mode Switch -> Ecosystem Closing Card.
export default {
  id: 'themes',
  async run(ctx) {
    const { t, config, page, wait, press, cursor, scroll, clearSelection, setStageTheme, showOutro } = ctx;

    // 1. Open Settings (pre-parked on Appearance theme gallery)
    await ctx.setChapter(4, t.chapters.themes.eyebrow, t.captions.themeWall);
    await press('Meta+Comma', ['⌘', ','], t.keys.settings, 1150);
    await wait(1350);

    // 2. Switch Mode dropdown to Dark — outer Studio Stage transitions to dark in sync
    const settingsInnerW = Math.min(config.appWidth, 1040);
    const settingsRight = Math.round((config.appWidth + settingsInnerW) / 2);
    const modeBtnX = settingsRight - 64;
    const modeBtnY = 129;

    await cursor.moveTo(modeBtnX, modeBtnY, 260);
    await cursor.click(modeBtnX, modeBtnY);
    await wait(320);
    await cursor.moveTo(modeBtnX, modeBtnY + 83, 180);
    await setStageTheme('dark');
    await cursor.click(modeBtnX, modeBtnY + 83);
    await cursor.hide();
    await wait(900);

    // 3. Return to Dark Mode outline with Sidebar open
    await ctx.caption(t.captions.themeDark);
    await press('Escape', ['Esc'], t.keys.back, 900);
    await wait(260);
    await clearSelection();
    await page.keyboard.press('Meta+Backslash');
    await scroll(-1400);
    await wait(1900);

    // 4. Closing Ecosystem Card (covers native desktop/mobile/MCP/performance highlights)
    await showOutro(t.outro);
    await wait(2800);
  },
};
