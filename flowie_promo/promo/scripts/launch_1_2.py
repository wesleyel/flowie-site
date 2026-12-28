"""Flowie 1.2 — 7-Act 30fps Launch Promo Storyboard."""

from __future__ import annotations

import datetime

from ..director import ID_RE, Director
from ..storyboard import ShowContext, Storyboard

show = Storyboard("Flowie 1.2 Launch Promo")


def _ensure_today_focus(d: Director, ctx: ShowContext) -> tuple[str, str]:
    """Ensure Today's Journal is open and a bullet has edit focus (no-op after act_journal)."""
    today_id = ctx.state.get("today_id")
    cur_page = d.page_id()
    if not today_id or cur_page.replace("-", "").lower() != str(today_id).replace("-", "").lower():
        d.rpc.call("shot.zoom", {"id": today_id or "today"})
        d.wait_idle(min_wait=0.08)
        today_id = d.page_id()
        ctx.state["today_id"] = today_id

    focused = d.try_focused_id()
    if focused is None:
        nid = d.create_node(today_id, "- .")
        d.caret(nid, 0, 1)
        d.cmd("edit.backspace")
        focused = nid
    return str(today_id), focused


def _ensure_research_todo(d: Director, ctx: ShowContext, today_id: str, restore_focus_id: str) -> str:
    """Ensure the `#research` source todo exists for Mirror/Query scenes."""
    if existing := ctx.state.get("research_todo_id"):
        return str(existing)
    try:
        hits = d.rpc.call("search", {"query": "Verify 0x5F3759DF"})
        if m := ID_RE.search(hits):
            todo_id = m.group(1)
            ctx.state["research_todo_id"] = todo_id
            return todo_id
    except RuntimeError:
        pass
    todo_id = d.create_node(today_id, "- [ ] Verify 0x5F3759DF Newton iteration #research @alex 2026-12-10")
    ctx.state["research_todo_id"] = todo_id
    d.caret(restore_focus_id)
    return todo_id


@show.act("scale", "Large Outline & 30fps Scrollbar Sweeps")
def act_scale(d: Director, ctx: ShowContext) -> None:
    wiki = ctx.ids["wiki"]
    state = d.state_info()
    d.snap(f"Home (Flowie Light) — {state['nodes']:,} nodes loaded from local SQLite", hold=1100, tag="home")
    d.scroll_px(0.0, 1500.0, caption="Smooth 30fps scroll glide from Home top", tag="glide")
    d.scroll_sweep(0.002, 1.0, steps=44, caption=f"Dragging main scrollbar across {state['display_rows']:,} rows (top → bottom)", hold_ms=900, tag="down")
    d.scroll_sweep(1.0, 0.0, steps=34, caption="Dragging main scrollbar smoothly back (bottom → top)", hold_ms=800, tag="up")
    d.fold(wiki, True, caption="Collapse the imported outline into one row", anim=300, hold=800, tag="collapse")
    d.fold(wiki, False, caption="Expand the imported outline", anim=333, hold=700, tag="expand")
    d.clear_focus_if_any()
    d.cmd_anim("edit.select_all", caption="Select all visible rows (Ctrl+A / Cmd+A)", anim=200, hold=750, tag="select_all")
    d.cmd_anim("search.escape", caption="Clear selection", anim=167, hold=0, tag="deselect")
    d.sidebar(open=True, width=272, expand=[wiki], caption=f"Outline Sidebar — {ctx.ids['article_count']} articles", anim=300, hold=650)
    d.scroll_sweep(0.0, 1.0, steps=40, caption="Dragging Outline Sidebar scrollbar (top → bottom)", hold_ms=850, sidebar=True, tag="sb_down")
    d.scroll_sweep(1.0, 0.0, steps=30, caption="Dragging Outline Sidebar scrollbar back (bottom → top)", hold_ms=750, sidebar=True, tag="sb_up")


@show.act("zoom", "Quick Jump & Infinite Zoom")
def act_zoom(d: Director, ctx: ShowContext) -> None:
    ids = ctx.ids
    d.palette_open("", caption="Quick Jump opened (Ctrl+K / Cmd+K)", anim=233, hold=250)
    d.type_palette("fast inv", caption="Typing in Quick Jump")
    d.palette_confirm(caption="Zooming into Fast inverse square root", anim=367, hold=750, tag="fast_inv")
    if d.state_info()["zoom"].replace("-", "").lower() != ids["fast_inv"]:
        d.zoom(ids["fast_inv"], caption="Fast inverse square root", anim=267, hold=500)

    d.star(ids["fast_inv"], caption="Starred article pinned immediately to Sidebar › Starred", anim=233, hold=800)
    d.cmd_anim("outline.expand_level", {"level": 1}, caption="Outline Level 1 (Alt+1)", anim=300, hold=750, tag="lvl1")
    d.cmd_anim("outline.expand_level", {"level": 2}, caption="Outline Level 2 (Alt+2)", anim=300, hold=650, tag="lvl2")
    d.zoom(ids["algorithm"], caption="Zooming into Algorithm subtree", anim=333, hold=100, tag="algo")
    d.scroll_to(ids["first_approx"], caption="Algorithm › First approximation — native 0x5F3759DF C code + LaTeX", anim=200, hold=1150, tag="approx")
    d.cmd_anim("nav.zoom_out", caption="Zoom Out level 1 back to Fast inverse square root", anim=333, hold=600, tag="out1")
    d.cmd_anim("nav.zoom_out", caption=f"Zoom Out level 2 back to `{ids['wiki_title']}` — scroll anchor preserved", anim=333, hold=850, tag="out2")


@show.act("journal", "Calendar -> Today & Explicit / Block Types")
def act_journal(d: Director, ctx: ShowContext) -> None:
    d.calendar_open(caption="Opened Month Calendar popover", anim=300, hold=1050)
    today_str = datetime.date.today().isoformat()
    d.calendar_open_day(today_str, caption=f"Selected today ({today_str}) in Calendar → Today's Journal", anim=400, hold=650, tag="today")
    ctx.state["today_id"] = d.page_id()
    d.caret(d.focused_id(), 0)

    d.slash_pick("/h1", "Heading 1")
    d.type_text("Graphics & Physics Notes", caption="Typing Heading 1 char-by-char", char_ms=65, final_ms=600, tag="h1")

    d.cmd_anim("edit.newline", caption="New bullet", anim=167, hold=0, tag="nl")
    ctx.state["research_todo_id"] = d.focused_id()
    d.slash_pick("/todo", "To-do")
    d.type_text(
        "Verify 0x5F3759DF Newton iteration #research @alex 2026-12-10",
        caption="Typing Todo — #research, @alex, and 2026-12-10 capsules light up live",
        char_ms=62,
        final_ms=850,
        tag="todo",
    )

    d.cmd_anim("edit.newline", caption="Creating child bullet", anim=167, hold=0, tag="child_nl")
    d.cmd_anim("edit.indent", caption="Indented under Todo", anim=167, hold=0, tag="indent")
    d.type_text("Compare Halley vs Newton convergence", caption="Typing indented child bullet", char_ms=60, final_ms=450, tag="child")
    d.cmd_anim("edit.note", caption="Opening inline Note (Alt+Enter)", anim=167, hold=0, tag="note_open")
    d.type_text("One iteration cuts error to 0.175%.", caption="Typing inline Note char-by-char", char_ms=60, final_ms=750, tag="note")
    d.cmd("edit.note")

    d.rpc.call("shot.cmd", {"id": "edit.newline"})
    d.cmd("edit.outdent")
    second_todo_id = d.focused_id()
    d.cmd_anim("format.block_kind", {"kind": "todo"}, caption="Creating second Todo", anim=167, hold=0, tag="todo2_kind")
    d.type_text("Draft benchmark write-up #research", caption="Typing second Todo", char_ms=62, final_ms=550, tag="todo2")
    d.cmd_anim("outline.move_up", caption="Reordered bullet upward (Ctrl+Shift+Up)", anim=267, hold=700, tag="move_up")
    d.cmd_anim("outline.move_down", caption="Moved bullet back down", anim=200, hold=100, tag="move_down")
    d.cmd_anim("outline.delete", caption="Bullet moved to Trash", anim=267, hold=600, tag="delete")
    d.cmd_anim("edit.undo", caption="Structural Undo restores bullet (Ctrl+Z)", anim=300, hold=800, tag="undo")
    d.caret(second_todo_id)

    d.cmd("edit.newline")
    d.type_text(
        "Key insight: ==bit-level shift== beats **division** in `O(1)`",
        caption="Typing inline Markdown (==highlight==, **bold**, `code`)",
        char_ms=60,
        final_ms=650,
        tag="markdown",
    )
    d.cmd_anim("edit.newline", caption="Cursor leaves line — Markdown syntax folds cleanly", anim=267, hold=800, tag="md_fold")


@show.act("math", "Continuous Inline & Display Math Diagnostics")
def act_math(d: Director, ctx: ShowContext) -> None:
    _, inline_id = _ensure_today_focus(d, ctx)
    prefix_txt = "Cost dropped from $50 to $5, while "
    d.type_text(prefix_txt, caption="Typing currency values ($50 and $5 stay plain text)", char_ms=60, final_ms=250, tag="prefix")
    d.type_text("$$", caption="Typing inline math delimiters $ $", char_ms=120, final_ms=250, tag="delims")
    d.caret(inline_id, len(prefix_txt) + 1)
    d.snap("Caret placed inside $|$", hold=300, tag="inside")
    d.type_text(
        r"y_{n+1} = y_n(\frac{3}{2} - \frac{x}{2}y_n^2)",
        caption="Typing inline LaTeX inside $|$ — live preview updates per keystroke",
        char_ms=68,
        final_ms=600,
        tag="inline_tex",
    )
    d.caret(inline_id)
    d.type_text(" converges.", caption="Moving past $ and finishing sentence", char_ms=62, final_ms=550, tag="suffix")
    d.cmd_anim("edit.newline", caption="$50 and $5 remain plain text while inline LaTeX folds", anim=267, hold=850, tag="inline_fold")

    math_id = d.focused_id()
    d.type_text("$$$$", caption="Typing display math delimiters $$ $$", every=2, char_ms=130, final_ms=280, tag="ddelims")
    d.caret(math_id, 2)
    formula_body = r"\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}"
    d.type_text(
        formula_body,
        caption="Continuous char-by-char LaTeX typing inside $$|$$ — live fault-tolerant preview",
        char_ms=72,
        final_ms=850,
        tag="display_tex",
    )

    full_math = f"$${formula_body}$$"
    d.caret(math_id, full_math.index(r"\sqrt") + len(r"\sqrt"))
    d.snap(r"Caret moved back right after \sqrt", hold=550, tag="sqrt_end")
    d.cmd_anim("edit.backspace", caption=r"Backspace 1: \sqr highlighted red; rest stays rendered", anim=167, hold=400, tag="sqr")
    d.cmd_anim(
        "edit.backspace",
        caption=r"Backspace 2: ONLY \sq renders red while integral, fraction, \pi and 2 stay intact!",
        anim=200,
        hold=1200,
        tag="sq_red",
    )

    with d.math_error_card(math_id, caption="ParseError diagnostic card pinpoints exact token span", hold=1250):
        pass

    d.caret(math_id, full_math.index(r"\sqrt") + len(r"\sq"))
    d.type_text("rt", caption="Typed `rt` back char-by-char — formula self-heals", char_ms=160, final_ms=750, tag="heal")
    d.caret(math_id)
    d.cmd_anim("edit.newline", caption="Cursor leaves line — display equation settles cleanly", anim=267, hold=900, tag="settled")


@show.act("links", "Links, /mirror & Live Query")
def act_links(d: Director, ctx: ShowContext) -> None:
    ids = ctx.ids
    today_id, ref_id = _ensure_today_focus(d, ctx)
    _ensure_research_todo(d, ctx, today_id, ref_id)

    d.type_text(
        "References: [[Fast inv",
        wait=0.25,
        caption="Typing `[[Fast inv` char-by-char with async autocomplete",
        char_ms=70,
        final_ms=750,
        anim_last_ms=300,
        tag="link1",
    )
    d.inline_confirm(caption="Inserted [[Fast inverse square root]] link capsule", anim=200, hold=450, tag="link1_ok")
    d.type_text(
        " & [[Quantum mech",
        wait=0.25,
        caption="Typing ` & [[Quantum mech` char-by-char",
        char_ms=70,
        final_ms=750,
        anim_last_ms=300,
        tag="link2",
    )
    d.rpc.call("shot.inline_confirm")
    d.wait_idle(min_wait=0.08)

    ref_txt = d.read_node(ref_id, depth=1)
    if ids["fast_inv"][:6] not in ref_txt or ids["qm"][:6] not in ref_txt:
        d.update_node(
            ref_id,
            f"References: [Fast inverse square root](flowie:{ids['fast_inv']}) & [Quantum mechanics](flowie:{ids['qm']})",
        )

    d.zoom(today_id, caption="Both bidirectional link capsules settled", anim=233, hold=700, tag="links", shortcut="")

    with d.hover_link(ids["qm"], ref_id, caption="Hover Preview card peeks Quantum mechanics without leaving Today", hold=1100):
        pass

    d.zoom(ids["qm"], caption="Opening Quantum mechanics", anim=333, hold=100, tag="qm", shortcut="", toast="Click · Open Link")
    d.scroll_to(ids["schrodinger"], caption="Quantum mechanics › Schrödinger equation rendered natively", anim=200, hold=850, tag="schrod")
    d.scroll_sweep(0.45, 1.0, steps=18, caption="Scrolling Quantum mechanics to Backlinks footer", hold_ms=1050, tag="backlinks")
    d.cmd_anim("nav.page_back", caption="Navigating back to Today's Journal", anim=333, hold=250, tag="page_back")

    d.caret(ref_id)
    d.cmd_anim("edit.newline", caption="New bullet for section heading", anim=133, hold=0, tag="h2_nl")
    d.slash_pick("/h2", "Heading 2", hold_ms=600, confirm_ms=200, after_ms=120)
    d.type_text("Active Focus", caption="Typing `Active Focus` heading char-by-char", char_ms=62, final_ms=480, tag="focus")

    d.cmd("edit.newline")
    d.cmd_anim("edit.indent", caption="Indented under Active Focus", anim=133, hold=0, tag="focus_indent")
    d.slash_pick("/mir", "Mirror", char_ms=100, hold_ms=700, confirm_ms=233, after_ms=300)
    d.type_palette("Verify 0x", caption="Selecting source bullet in Mirror palette", final_hold_ms=800, tag="mir_pick")
    d.palette_confirm(caption="Live Mirror inserted under Active Focus", anim=300, hold=800, tag="mirrored")
    mirror_id = d.focused_id()
    ctx.state["mirror_id"] = mirror_id

    d.caret(mirror_id)
    d.type_text(" · verified", caption="Typing on mirror (' · verified') — source & mirror sync char-by-char", char_ms=92, final_ms=950, tag="sync")

    d.caret(mirror_id)
    d.cmd("edit.newline")
    d.cmd("edit.outdent")
    d.cmd("format.block_kind", {"kind": "bullet"})
    query_id = d.focused_id()
    d.type_text('{{query " "}}', caption='Typing `{{query " "}}` char-by-char to query the entire outline', char_ms=70, final_ms=550, tag="qspace")
    d.zoom(today_id, caption='Evaluating embedded `{{query " "}}`', anim=300, hold=200, tag="qrender", shortcut="")
    d.cmd_anim("nav.scroll_bottom", caption='Embedded `{{query " "}}` live results (Page 1)', anim=233, hold=950, tag="qlive")

    total_matches = int(d.query_info(query_id)["total"])
    tree_nodes = int(d.state_info()["nodes"])
    count_note_id = d.create_node(today_id, "- .")
    ctx.state["count_note_id"] = count_note_id
    d.caret(count_note_id, 0, 1)
    d.cmd("edit.backspace")
    d.type_text(
        f"Found {total_matches:,} matches across {tree_nodes:,} nodes — live pagination & folding",
        caption=f"Typing exact count ({total_matches:,} matches / {tree_nodes:,} nodes) below query",
        char_ms=62,
        final_ms=950,
        tag="qcount",
    )
    d.rpc.call("shot.zoom", {"id": today_id})
    d.wait_idle(min_wait=0.08)

    d.query_page(query_id, 1, caption="Flipped inline query to Page 2 (items 21–40)", tag="qpage2")
    d.query_page(query_id, 2, caption="Flipped inline query to Page 3 (items 41–60)", hold=800, tag="qpage3")
    d.query_page(query_id, 0, caption="Flipped back to Page 1 (items 1–20)", tag="qpage1")

    for collapsed, tag, cap, hold in [
        (True, "qfold", "Collapsed embedded query into one clean chip", 900),
        (False, "qunfold", "Expanded embedded query back open", 850),
    ]:
        d.rpc.call("shot.fold", {"id": query_id, "collapsed": collapsed})
        d.rpc.call("shot.zoom", {"id": today_id})
        d.cmd("nav.scroll_bottom")
        d.record_anim(d._next_slug(tag), cap, 300, hold)

    d.caret(query_id, len('{{query " "'))
    d.snap("Editing query expression in place", hold=500, tag="qcaret")
    for b_idx in range(1, 4):
        d.cmd("edit.backspace")
        d.snap("Clearing temporary space filter char-by-char", hold=200, tag=f"qdel_{b_idx}")
    d.type_text("is:todo is:open #research", caption="Typing formal query `is:todo is:open #research` char-by-char", char_ms=65, final_ms=600, tag="qformal")
    d.rpc.call("shot.zoom", {"id": today_id})
    d.cmd("nav.scroll_bottom")
    d.record_anim(d._next_slug("qformal_live"), "Formal live query `is:todo is:open #research` active", 300, 900)

    d.caret(mirror_id)
    d.cmd("edit.newline")
    d.cmd("format.block_kind", {"kind": "todo"})
    d.type_text("Publish 30fps promo #research", caption="Typing new #research todo — appears live inside query below", char_ms=62, final_ms=800, tag="new_task")
    if research_todo_id := ctx.state.get("research_todo_id"):
        d.complete(research_todo_id, True, caption="Task checked off — source, mirror, and embedded query update in unison", anim=333, hold=950, tag="sync_done")


@show.act("search", "Incremental 30fps Search, Command Palette & Quick Capture")
def act_search(d: Director, ctx: ShowContext) -> None:
    ids = ctx.ids
    d.rpc.call("shot.zoom", {"id": ids["wiki"]})
    d.cmd("nav.scroll_top")
    d.record_anim(d._next_slug("ready"), f"In `{ids['wiki_title']}` ({ids['article_count']} articles) — ready for Ctrl+F search", 333, 300)

    d.type_search("quantum m", caption="Searching the imported outline (results update every keystroke)")
    d.search_expand(ids["qm"], caption="Inline-expanded Quantum mechanics hit children right inside search", anim=300, hold=850)
    d.rpc.call("shot.search", {"query": ""})

    d.cmd_anim("nav.today", caption="Returning to Today's Journal", anim=333, hold=200, tag="today")
    d.cmd_anim("app.command_palette", caption="Command Palette opened (Ctrl+Shift+K / Cmd+Shift+K)", anim=267, hold=450, tag="cmdpal")
    d.type_palette("Typewriter", caption="Typing in Command Palette", final_hold_ms=700, tag="cmd_type")
    d.palette_confirm(caption="Typewriter Mode toggled on", anim=267, hold=650, tag="typewriter")

    if count_note_id := ctx.state.get("count_note_id"):
        d.caret(count_note_id)
        d.cmd("edit.newline")
    elif d.try_focused_id() is not None:
        d.cmd("edit.newline")
    else:
        _ensure_today_focus(d, ctx)
    d.cmd("format.block_kind", {"kind": "bullet"})
    d.type_text("Ship Flowie 1.2 launch film in 30fps #idea", caption="Typing captured '#idea' bullet char-by-char", char_ms=62, final_ms=850, tag="idea")


@show.act("themes", "Curated Themes & Dark Finale")
def act_themes(d: Director, ctx: ShowContext) -> None:
    d.settings("appearance", caption="Settings › Appearance — Flowie Light (warm rice-paper)", anim=300, hold=750, tag="light")
    theme_stops = [
        ("celadon", "Theme: Celadon Eye-Care (light)", "light", "celadon-light", None),
        ("amber", "Theme: Candlelight Eye-Care (dark)", "dark", None, "amber-night"),
        ("tokyo", "Theme: Tokyo Night (dark)", "dark", None, "tokyonight"),
        ("dark", "Theme: Flowie Dark (sumi-ink)", "dark", None, "flowie-dark"),
    ]
    for tag, label, mode, lt, dt in theme_stops:
        d.theme(mode=mode, light_theme=lt, dark_theme=dt, caption=label, anim=233, hold=850, tag=tag)

    d.rpc.call("shot.zoom", {"id": ctx.state.get("today_id") or "today"})
    d.clear_focus_if_any()
    d.cmd("nav.scroll_top")
    d.record_anim(d._next_slug("finale"), "Finale — Today's Journal in Flowie Dark", 367, 2200)
