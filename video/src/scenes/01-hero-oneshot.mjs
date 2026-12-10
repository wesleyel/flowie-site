// Act 1: One-shot Hero Take — strictly top-to-bottom walk through every core block type (zero jumping back up).
export default {
  id: 'hero',
  async run(ctx) {
    const { t, page, wait, focus, press, paste, typeFast, scroll, caretBox, camera, clearSelection } = ctx;

    // 1. Establishing shot: clean overview of the full outliner canvas
    await ctx.setChapter(0, t.chapters.hero.eyebrow, t.captions.heroOverview);
    await wait(1600);

    // 2. Row 1: Inline Markdown — reveal-at-caret with zero layout jump
    await focus(t.rows.richLine);
    await page.keyboard.press('Home');
    await ctx.caption(t.captions.heroMarkdown);
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('ArrowRight');
      await wait(20);
    }
    await wait(1350);

    // 3. Row 2: Native LaTeX + tolerant ParseError inline preview (strictly 1 row down)
    await focus(t.rows.mathLine);
    await page.keyboard.press('End');
    for (let i = 0; i < (t.typed.mathLeftSteps || 16); i++) {
      await page.keyboard.press('ArrowLeft');
      await wait(14);
    }
    await ctx.caption(t.captions.heroMath);
    const mathBox = await caretBox();
    if (mathBox) await camera.zoomTo(Math.min(520, mathBox.left), mathBox.top + 16, 1.18);
    await wait(1500);
    await clearSelection();
    await camera.reset();

    // 4. Row 4 -> 5: Quote + Multi-line Code Card (/code + instant paste)
    await focus(t.rows.quoteLine);
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await wait(80);
    await ctx.caption(t.captions.heroCode);
    await ctx.showKeys(['/', 'code'], t.keys.code, 1100);
    await typeFast('/code', 22);
    await wait(220);
    await page.keyboard.press('Enter');
    await wait(140);
    await paste(t.typed.code);
    await wait(900);

    // 5. Row 6: Smooth scroll down to reveal the vector SVG chart right below the code card
    await clearSelection();
    await scroll(240);
    await ctx.caption(t.captions.heroSvg);
    await wait(1300);

    // 6. Section 2 — Step A (Row 7): Live /query synced with to-do checkboxes
    await scroll(300);
    await wait(240);
    await focus(t.rows.todo1);
    await ctx.caption(t.captions.heroQuery);
    await wait(350);
    await press('Meta+Enter', ['⌘', '↩'], '', 950);
    await wait(1250);

    // 7. Section 2 — Step B (Row 8, strictly 1 row down): F2 capsule panel + global #tag rename
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowLeft');
    await wait(120);
    await ctx.caption(t.captions.heroCapsule);
    const tagBox = await caretBox();
    await press('F2', ['F2'], t.keys.f2, 1300);
    await wait(300);
    if (tagBox) await camera.zoomTo(Math.min(480, tagBox.left), tagBox.top + 36, 1.18);
    await wait(1000);
    await typeFast(t.typed.newTag, 36);
    await wait(420);
    await page.keyboard.press('Enter');
    await wait(1050);
    await camera.reset();

    // 8. Section 2 — Step C (Row 10, strictly downward): Live Mirror real-time sync
    await focus(t.rows.mirrorSrc);
    await page.keyboard.press('End');
    await ctx.caption(t.captions.heroMirror);
    await ctx.showKeys(['◎'], t.keys.mirror, 1100);
    await typeFast(t.typed.mirrorAppend, 55);
    await wait(1350);
    await clearSelection();
  },
};
