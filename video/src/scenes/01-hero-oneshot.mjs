// Act 1: One-shot Hero Take — walks down one live page and reveals every core block type.
export default {
  id: 'hero',
  async run(ctx) {
    const { t, page, wait, focus, press, paste, typeFast, scroll, caretBox, camera, clearSelection } = ctx;

    // 1. Establishing shot: clean overview of the full outliner canvas
    await ctx.setChapter(0, t.chapters.hero.eyebrow, t.captions.heroOverview);
    await wait(1900);

    // 2. Inline Markdown: reveal-at-caret with zero layout jump
    await ctx.caption(t.captions.heroMarkdown);
    await focus(t.rows.richLine);
    await page.keyboard.press('Home');
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('ArrowRight');
      await wait(24);
    }
    await wait(1400);

    // 3. Native LaTeX + tolerant ParseError diagnostic preview
    await ctx.caption(t.captions.heroMath);
    await focus(t.rows.mathLine);
    await page.keyboard.press('End');
    for (let i = 0; i < (t.typed.mathLeftSteps || 16); i++) {
      await page.keyboard.press('ArrowLeft');
      await wait(16);
    }
    const mathBox = await caretBox();
    if (mathBox) await camera.zoomTo(Math.min(520, mathBox.left), mathBox.top + 16, 1.18);
    await wait(1500);
    await clearSelection();
    await wait(700);
    await camera.reset();

    // 4. Quote + Multi-line Code Card (/code + instant paste) + Vector SVG
    await ctx.caption(t.captions.heroBlocks);
    await focus(t.rows.quoteLine);
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await wait(100);
    await ctx.showKeys(['/', 'code'], t.keys.code, 1100);
    await typeFast('/code', 24);
    await wait(220);
    await page.keyboard.press('Enter');
    await wait(160);
    await paste(t.typed.code);
    await wait(500);
    await clearSelection();
    await scroll(290);
    await wait(1100);

    // 5. Live /query: tick a to-do and watch the embedded query card update live
    await ctx.caption(t.captions.heroQuery);
    await scroll(260);
    await wait(450);
    await focus(t.rows.todo1);
    await press('Meta+Enter', ['⌘', '↩'], '', 950);
    await wait(1300);

    // 6. Live Mirror: edit original, mirror updates synchronously right below
    await ctx.caption(t.captions.heroMirror);
    await focus(t.rows.mirrorSrc);
    await scroll(180);
    await page.keyboard.press('End');
    await ctx.showKeys(['◎'], t.keys.mirror, 1100);
    await typeFast(t.typed.mirrorAppend, 60);
    await wait(1300);

    // 7. F2 unified capsule panel + global #tag rename across the outline
    await ctx.caption(t.captions.heroCapsule);
    await focus(t.rows.todo2);
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowLeft');
    await wait(140);
    const tagBox = await caretBox();
    await press('F2', ['F2'], t.keys.f2, 1300);
    await wait(320);
    if (tagBox) await camera.zoomTo(Math.min(480, tagBox.left), tagBox.top + 36, 1.18);
    await wait(1100);
    await typeFast(t.typed.newTag, 38);
    await wait(450);
    await page.keyboard.press('Enter');
    await wait(1000);
    await camera.reset();
    await clearSelection();
  },
};
