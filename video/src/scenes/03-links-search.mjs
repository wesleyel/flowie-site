// Act 3: Bidirectional Links ([[), Hover Preview Popover, Backlinks, and Structured ⌘F Search.
export default {
  id: 'links',
  async run(ctx) {
    const { t, page, wait, focus, press, paste, typeFast, caretBox, cursor, camera, clearSelection } = ctx;

    // 1. Create a [[ link inline and hover it for the real preview popover
    await ctx.setChapter(2, t.chapters.links.eyebrow, t.captions.linksCreate);
    await focus(t.rows.secEdit);
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await wait(100);
    await paste(t.typed.linkPrefix);
    await ctx.showKeys(['[', '['], t.keys.link, 1100);
    await typeFast('[[' + t.typed.linkQuery, 28);
    await wait(420);
    await page.keyboard.press('Enter');
    await wait(240);

    const box = await caretBox();
    const linkX = box ? Math.max(160, box.left - (t.typed.linkHoverOffset || 32)) : 260;
    const linkY = box ? box.top + box.height * 0.5 : 196;
    await clearSelection();

    await cursor.moveTo(linkX, linkY, 320);
    await wait(450);
    await camera.zoomTo(linkX, linkY + 40, 1.15);
    await wait(1350);

    // 2. Click the link to jump straight to target page with Backlinks
    await ctx.caption(t.captions.linksBacklink);
    await camera.reset();
    await cursor.click(linkX, linkY);
    await cursor.hide();
    await clearSelection();
    await wait(1600);

    // 3. Structured ⌘F search across Home
    await ctx.caption(t.captions.linksFind);
    await page.keyboard.press('Meta+Shift+h');
    await wait(240);
    await clearSelection();
    await press('Meta+f', ['⌘', 'F'], t.keys.find, 1150);
    await wait(220);
    await paste(t.typed.searchQuery);
    await wait(1650);
    await page.keyboard.press('Escape');
    await wait(260);
  },
};
