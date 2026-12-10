// Act 2: Outline Sidebar (⌘\), Depth Folding (⌃1 / ⌃0), and Infinite Zoom (⌘] / ⌘[).
export default {
  id: 'structure',
  async run(ctx) {
    const { t, wait, focus, press, scroll, clearSelection } = ctx;

    await scroll(-1600);
    await clearSelection();

    // 1. Toggle Outline Sidebar showing Starred + Outline tree
    await ctx.setChapter(1, t.chapters.structure.eyebrow, t.captions.structSidebar);
    await press('Meta+Backslash', ['⌘', '\\'], t.keys.sidebar, 1150);
    await wait(1400);

    // 2. Depth folding with ⌃1 and ⌃0 (focus outline first so shortcuts target the active page)
    await focus(t.rows.secEdit);
    await ctx.caption(t.captions.structFold);
    await press('Control+1', ['⌃', '1'], t.keys.fold1, 1000);
    await wait(1200);
    await press('Control+0', ['⌃', '0'], t.keys.fold0, 1000);
    await wait(1050);

    // Close sidebar for clean zoom focus
    await press('Meta+Backslash', [], '', 0);
    await wait(220);

    // 3. Zoom into a section as its own page, then zoom back out
    await focus(t.rows.secEdit);
    await ctx.caption(t.captions.structZoom);
    await press('Meta+]', ['⌘', ']'], t.keys.zoomIn, 1050);
    await wait(1450);
    await press('Meta+[', ['⌘', '['], t.keys.zoomOut, 1050);
    await wait(1000);
  },
};
