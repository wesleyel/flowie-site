"""Flowie Website 5-Act One-Take Promo Storyboard (adapted from `flowie-site/video`).

Runs from a clean, empty SQLite database (`db_mode="clean"`) in one continuous take,
typing every outline item, inline narrative prompt, caption, and popup query char-by-char.
"""

from __future__ import annotations

from pathlib import Path

from ..director import ID_RE, Director
from ..storyboard import ShowContext, Storyboard

show = Storyboard("Flowie Website 5-Act One-Take Promo", db_mode="clean")

SVG_ASSET = Path(__file__).resolve().parent.parent.parent / "assets" / "retention-curve.svg"


def _find_first_id(d: Director, query: str) -> str | None:
    try:
        res = d.rpc.call("search", {"query": query})
    except RuntimeError:
        return None
    m = ID_RE.search(res)
    return m.group(1) if m else None


def _ensure_workspace(d: Director, ctx: ShowContext) -> dict[str, str]:
    """Ensure core pages exist when running individual acts with `--acts`."""
    if "hero_id" in ctx.state:
        return ctx.state

    hero_id = _find_first_id(d, "Flowie Outliner")
    launch_id = _find_first_id(d, "Spring Launch")
    sec_edit_id = _find_first_id(d, "Editing & Math")

    if not hero_id:
        hero_id = d.create_node("home", "- Flowie Outliner")
    if not sec_edit_id:
        sec_edit_id = d.create_node(hero_id, "- ## Editing & Math")
    if not launch_id:
        launch_id = d.create_node("home", "- Spring Launch")
        d.create_node(launch_id, "- [ ] Publish promo walkthrough @Alex #launch")

    ctx.state["hero_id"] = hero_id
    ctx.state["launch_id"] = launch_id
    ctx.state["sec_edit_id"] = sec_edit_id
    return ctx.state


@show.act("hero", "One-Shot Hero · All Blocks")
def act_hero(d: Director, ctx: ShowContext) -> None:
    hero_id = d.ensure_empty_bullet("home")
    ctx.state["hero_id"] = hero_id
    d.snap("Blank local outline — ready for one-take authoring", hold=850, tag="blank")

    # Root pages & narrative overview typed by hand
    d.type_text(
        "Flowie Outliner",
        caption="Typing root page title `Flowie Outliner`",
        char_ms=64,
        final_ms=350,
        tag="hero_title",
    )
    d.cmd_anim("edit.note", caption="Adding overview note under Flowie Outliner", anim=167, hold=0, tag="hero_note_open")
    d.type_text(
        "Headings, to-dos, math, quotes, code, queries — every block is an outline node",
        caption="Typing overview prompt char-by-char",
        char_ms=52,
        final_ms=650,
        tag="hero_note",
    )
    d.cmd("edit.note")

    d.cmd("edit.newline")
    launch_id = d.focused_id()
    ctx.state["launch_id"] = launch_id
    d.type_text("Spring Launch", caption="Creating `Spring Launch` page", char_ms=62, final_ms=250, tag="launch_title")

    d.cmd("edit.newline")
    d.cmd("edit.indent")
    theme_todo_id = d.focused_id()
    d.slash_pick("/todo", "To-do", hold_ms=420)
    d.type_text(
        "Ship 12 light, eye-care & dark themes #design",
        caption="Typing completed design to-do",
        char_ms=54,
        final_ms=350,
        tag="launch_t1",
    )
    d.complete(theme_todo_id, True, caption="Checked off completed item", anim=233, hold=250, toast=False, tag="launch_t1_done")

    d.cmd("edit.newline")
    d.slash_pick("/todo", "To-do", hold_ms=420)
    d.type_text(
        "Publish promo walkthrough @Alex #launch",
        caption="Typing `@Alex #launch` to-do",
        char_ms=54,
        final_ms=350,
        tag="launch_t2",
    )

    d.cmd("edit.newline")
    d.cmd("format.block_kind", {"kind": "bullet"})
    d.type_text(
        "Keep the first five minutes calm, obvious, and local-first",
        caption="Typing local-first guiding principle",
        char_ms=52,
        final_ms=400,
        tag="launch_note",
    )

    d.cmd("edit.newline")
    d.cmd("edit.outdent")
    reading_id = d.focused_id()
    ctx.state["reading_id"] = reading_id
    d.type_text("Reading & Ideas", caption="Creating `Reading & Ideas` page", char_ms=62, final_ms=250, tag="reading_title")

    d.cmd("edit.newline")
    d.cmd("edit.indent")
    book1_id = d.focused_id()
    d.slash_pick("/todo", "To-do", hold_ms=420)
    d.type_text(
        "*Make It Stick* — spaced repetition & active recall #reading",
        caption="Typing reading note",
        char_ms=52,
        final_ms=300,
        tag="read_t1",
    )
    d.complete(book1_id, True, caption="Checked off finished book", anim=200, hold=200, toast=False, tag="read_t1_done")

    d.cmd("edit.newline")
    d.slash_pick("/todo", "To-do", hold_ms=420)
    d.type_text(
        "*The Design of Everyday Things* — natural mapping #reading",
        caption="Typing active reading task",
        char_ms=52,
        final_ms=300,
        tag="read_t2",
    )

    d.cmd("edit.newline")
    d.cmd("format.block_kind", {"kind": "bullet"})
    backlink_row_id = d.focused_id()
    d.type_text("See ", caption="Preparing backlink reference", char_ms=55, final_ms=150, tag="ref_pre")
    d.type_text(
        "[[Spring",
        wait=0.2,
        caption="Typing `[[Spring` to link `Spring Launch`",
        char_ms=68,
        final_ms=550,
        anim_last_ms=267,
        tag="ref_link",
    )
    d.inline_confirm(caption="Linked `[[Spring Launch]]` for backlinks", anim=200, hold=350, tag="ref_ok")
    ref_txt = d.read_node(backlink_row_id, depth=1)
    if launch_id[:6] not in ref_txt:
        d.update_node(backlink_row_id, f"See [Spring Launch](flowie:{launch_id})")

    # Enter `Flowie Outliner` canvas and build every block type in one top-to-bottom take
    d.zoom(hero_id, caption="Entering Flowie Outliner hero canvas", anim=333, hold=450, shortcut="", toast="Click · Open Page", tag="enter_hero")

    sec_edit_id = d.ensure_empty_bullet(hero_id)
    ctx.state["sec_edit_id"] = sec_edit_id
    d.slash_pick("/h2", "Heading 2", hold_ms=480)
    d.type_text("Editing & Math", caption="Typing section heading `Editing & Math`", char_ms=62, final_ms=350, tag="sec_edit")
    d.cmd_anim("edit.note", caption="Typing section prompt in inline Note", anim=167, hold=0, tag="sec_edit_note_open")
    d.type_text(
        "Markdown expands only at the caret, with zero layout jump",
        caption="Typing reveal-at-caret prompt",
        char_ms=52,
        final_ms=550,
        tag="sec_edit_note",
    )
    d.cmd("edit.note")

    # 1. Reveal-at-caret Markdown, ==highlight==, {green}seven colors{/}, #tags, @mentions
    d.cmd("edit.newline")
    d.cmd("edit.indent")
    rich_id = d.focused_id()
    d.cmd("format.block_kind", {"kind": "bullet"})
    d.type_text(
        "Inline **reveal-at-caret**, ==highlight==, {green}seven colors{/}, #launch @Alex",
        caption="Typing inline Markdown, ==highlight==, {green}seven colors{/}, #launch @Alex",
        char_ms=54,
        final_ms=450,
        tag="rich_line",
    )
    d.cmd_anim("edit.newline", caption="Cursor leaves line — Markdown folds with zero layout jump", anim=267, hold=400, tag="rich_fold")
    math_id = d.focused_id()
    d.walk_caret(
        rich_id,
        [0, 3, 7, 10, 16, 28, 34, 48],
        caption="Markdown expands only at the caret, with zero layout jump",
        tag="reveal_walk",
    )

    # 2. Native inline LaTeX + tolerant error diagnostic + plain $5 currency
    d.caret(math_id)
    d.type_text(
        r"Native math: $R = e^{-t/S}$, tolerant check: $\frac{1}{\sqrt{x+1$, price $5 stays plain",
        caption="Typing inline LaTeX, intentional ParseError, and plain $5 currency",
        char_ms=58,
        final_ms=700,
        tag="math_inline",
    )
    d.cmd("edit.newline")
    dmath_id = d.focused_id()
    with d.math_error_card(math_id, caption="Native live LaTeX with inline error diagnostics", hold=1200):
        pass

    # 3. Display LaTeX
    d.caret(dmath_id)
    d.type_text("$$$$", caption="Typing display math delimiters $$ $$", every=2, char_ms=120, final_ms=250, tag="dmath_delims")
    d.caret(dmath_id, 2)
    d.type_text(
        r"\int_0^T e^{-t/S}\,dt = S\bigl(1 - e^{-T/S}\bigr)",
        caption="Typing display LaTeX inside $$|$$",
        char_ms=62,
        final_ms=750,
        tag="dmath_body",
    )
    d.caret(dmath_id)
    d.cmd_anim("edit.newline", caption="Display equation settled cleanly", anim=267, hold=500, tag="dmath_fold")

    # 4. Quote + Multi-line Code Card
    d.slash_pick("/quote", "Quote", hold_ms=480)
    d.type_text(
        "Great tools stay quiet until the moment you need them",
        caption="Typing blockquote",
        char_ms=54,
        final_ms=550,
        tag="quote",
    )

    d.cmd("edit.newline")
    code_id = d.focused_id()
    d.slash_pick("/code", "Code Block", hold_ms=520, toast="/code · Code card")
    d.type_text(
        'fn main() {\n    println!("Hello, Flowie!");\n}',
        caption="Typing multi-line Rust snippet inside /code card",
        char_ms=58,
        final_ms=750,
        tag="code",
    )

    # 5. Crisp Vector SVG + typed caption
    d.caret(code_id)
    d.cmd("edit.newline")
    d.cmd("format.block_kind", {"kind": "bullet"})
    d.insert_image(SVG_ASSET, caption="Drop crisp vector SVGs right into any bullet", toast="Drop · Vector SVG", tag="svg_drop")
    d.type_text(
        "Spaced repetition curve · native vector SVG",
        caption="Typing SVG figure caption char-by-char",
        char_ms=58,
        final_ms=800,
        tag="svg_caption",
    )

    # 6. Section 2: Live Query & Mirror
    d.cmd("edit.newline")
    d.cmd("edit.outdent")
    sec_query_id = d.focused_id()
    ctx.state["sec_query_id"] = sec_query_id
    d.slash_pick("/h2", "Heading 2", hold_ms=480)
    d.type_text("Live Query & Mirror", caption="Typing section heading `Live Query & Mirror`", char_ms=62, final_ms=350, tag="sec_query")
    d.cmd_anim("edit.note", caption="Adding live query prompt in inline Note", anim=167, hold=0, tag="sec_query_note_open")
    d.type_text(
        "Live /query embeds real-time to-dos that stay in sync",
        caption="Typing live query prompt",
        char_ms=52,
        final_ms=550,
        tag="sec_query_note",
    )
    d.cmd("edit.note")

    d.cmd("edit.newline")
    d.cmd("edit.indent")
    todo1_id = d.focused_id()
    ctx.state["todo1_id"] = todo1_id
    d.slash_pick("/todo", "To-do", hold_ms=450)
    d.type_text("Review release checklist #launch", caption="Typing first release to-do", char_ms=56, final_ms=350, tag="todo1")

    d.cmd("edit.newline")
    todo2_id = d.focused_id()
    ctx.state["todo2_id"] = todo2_id
    d.slash_pick("/todo", "To-do", hold_ms=450)
    d.type_text("Publish bilingual website #launch", caption="Typing second release to-do", char_ms=56, final_ms=350, tag="todo2")

    d.cmd("edit.newline")
    d.cmd("format.block_kind", {"kind": "bullet"})
    query_id = d.focused_id()
    ctx.state["query_id"] = query_id
    d.slash_pick("/query", "Embedded Query", hold_ms=500)
    d.type_text("is:todo is:open", caption="Typing live query `is:todo is:open`", char_ms=62, final_ms=450, tag="query_expr")
    d.zoom(hero_id, caption="Evaluating live embedded /query", anim=267, hold=200, shortcut="", tag="query_eval")
    d.cmd("nav.scroll_bottom")
    d.complete(todo1_id, True, caption="Live /query embeds real-time to-dos that stay in sync", anim=333, hold=950, tag="query_sync")

    # 7. F2 Capsule Panel + global #tag rename
    d.caret(todo2_id, len("Publish bilingual website ") + 2)
    d.capsule_open(caption="Press F2 to edit capsules and rename #tags everywhere", anim=233, hold=550, toast="F2 · Edit capsule", tag="f2_open")
    d.type_capsule("#ship", caption="Renaming `#launch` to `#ship` in Capsule Panel", tag="f2_type")
    d.capsule_confirm(caption="Global #tag rename updates #launch → #ship everywhere", anim=300, hold=900, tag="f2_apply")

    # 8. Live Mirror real-time sync
    d.caret(query_id)
    d.cmd("edit.newline")
    d.cmd("format.block_kind", {"kind": "bullet"})
    mirror_src_id = d.focused_id()
    ctx.state["mirror_src_id"] = mirror_src_id
    d.type_text(
        "Key milestone — edit here, mirror updates live",
        caption="Typing milestone source bullet",
        char_ms=56,
        final_ms=350,
        tag="mirror_src",
    )
    d.cmd("edit.newline")
    d.slash_pick("/mir", "Mirror", hold_ms=550, toast="/mirror · Live Mirror")
    d.type_palette("Key milestone", caption="Selecting source bullet in Mirror palette", final_hold_ms=650, tag="mirror_pick")
    d.palette_confirm(caption="Live Mirror inserted", anim=300, hold=600, tag="mirror_ok")
    d.caret(mirror_src_id)
    d.type_text(" ✓", caption="Live Mirror keeps the same bullet synced everywhere", char_ms=95, final_ms=1000, tag="mirror_sync")
    d.clear_focus_if_any()


@show.act("structure", "Sidebar, Folding & Zoom")
def act_structure(d: Director, ctx: ShowContext) -> None:
    st = _ensure_workspace(d, ctx)
    hero_id = st["hero_id"]
    launch_id = st["launch_id"]
    sec_edit_id = st["sec_edit_id"]

    if d.page_id().replace("-", "").lower() != hero_id.replace("-", "").lower():
        d.rpc.call("shot.zoom", {"id": hero_id})
        d.wait_idle(min_wait=0.08)
    d.cmd("nav.scroll_top")

    d.rpc.call("shot.star", {"id": launch_id})
    d.star(hero_id, caption="Starred Flowie Outliner to Sidebar › Starred", anim=233, hold=450, toast="Click · Star Page", tag="star_hero")
    d.sidebar(
        open=True,
        width=272,
        expand=[hero_id],
        caption="Outline sidebar keeps the full tree one keystroke away",
        anim=300,
        hold=950,
    )

    d.caret(sec_edit_id, 0)
    d.cmd_anim("outline.expand_level", {"level": 1}, caption="Fold outline to depth level 1", anim=300, hold=850, tag="fold_lvl1")
    d.cmd_anim("outline.expand_all", caption="Expand the entire outline back open", anim=300, hold=800, tag="expand_all")

    d.sidebar(open=False, caption="Closing sidebar for focused zoom", anim=233, hold=200, toast=False, tag="sb_close")
    d.caret(sec_edit_id, 0)
    d.zoom(sec_edit_id, caption="Every bullet is its own page — zoom in cleanly", anim=333, hold=1000, tag="zoom_in")
    d.cmd_anim("nav.zoom_out", caption="Zoom back out to Flowie Outliner", anim=333, hold=800, tag="zoom_out")


@show.act("links", "Links, Backlinks & Search")
def act_links(d: Director, ctx: ShowContext) -> None:
    st = _ensure_workspace(d, ctx)
    hero_id = st["hero_id"]
    launch_id = st["launch_id"]
    sec_edit_id = st["sec_edit_id"]

    if d.page_id().replace("-", "").lower() != hero_id.replace("-", "").lower():
        d.rpc.call("shot.zoom", {"id": hero_id})
        d.wait_idle(min_wait=0.08)

    d.caret(sec_edit_id)
    d.cmd("edit.newline")
    d.cmd("edit.indent")
    d.cmd("format.block_kind", {"kind": "bullet"})
    link_row_id = d.focused_id()

    d.type_text("Connected to ", caption="Typing prefix before `[[` link", char_ms=60, final_ms=200, tag="link_prefix")
    d.type_text(
        "[[Spring",
        wait=0.2,
        caption="Typing `[[Spring` to link `Spring Launch`",
        char_ms=68,
        final_ms=600,
        anim_last_ms=267,
        tag="link_query",
    )
    d.inline_confirm(caption="Type [[ to link any page", anim=200, hold=450, toast="[[ · Link page", tag="link_ok")
    txt = d.read_node(link_row_id, depth=1)
    if launch_id[:6] not in txt:
        d.update_node(link_row_id, f"Connected to [Spring Launch](flowie:{launch_id})")

    d.zoom(hero_id, caption="Bidirectional link capsule settled", anim=233, hold=450, shortcut="", tag="link_settle")
    with d.hover_link(launch_id, link_row_id, dx=180.0, caption="Hover for an instant context preview", hold=1150):
        pass

    d.zoom(
        launch_id,
        caption="Click to jump straight in, with grouped backlinks below",
        anim=333,
        hold=1200,
        shortcut="",
        toast="Click · Open Link",
        tag="backlinks",
    )

    d.cmd_anim("nav.zoom_home", caption="Returning to Home outline", anim=300, hold=350, tag="home")
    d.type_search("is:todo @Alex", caption="Structured search filters by status, #tags, @people, and dates")
    d.cmd_anim("search.escape", caption="Clear search filter", anim=200, hold=200, tag="search_clear")


@show.act("keyboard", "Quick Jump & Commands")
def act_keyboard(d: Director, ctx: ShowContext) -> None:
    _ensure_workspace(d, ctx)
    d.palette_open("", caption="Quick Jump jumps to any page in milliseconds", anim=233, hold=450)
    d.type_palette("Outliner", caption="Typing `Outliner` in Quick Jump", final_hold_ms=650, tag="jump_type")
    d.palette_confirm(caption="Jumped straight into Flowie Outliner", anim=333, hold=550, tag="jump_go")
    d.clear_focus_if_any()
    d.cmd("nav.scroll_top")

    d.cmd_anim("app.command_palette", caption="Command Palette puts every action at your fingertips", anim=267, hold=550, tag="cmd_open")
    d.type_palette("Reading", caption="Filtering commands in Command Palette", final_hold_ms=700, tag="cmd_type")
    d.cmd_anim("search.escape", caption="Close Command Palette", anim=200, hold=250, tag="cmd_close")


@show.act("themes", "12 Themes & Platforms")
def act_themes(d: Director, ctx: ShowContext) -> None:
    st = _ensure_workspace(d, ctx)
    hero_id = st["hero_id"]

    d.settings("appearance", caption="12 built-in light, eye-care, and dark themes", anim=300, hold=800, tag="wall")
    theme_stops = [
        ("celadon", "Theme: Celadon Eye-Care (light)", "light", "celadon-light", None, None),
        ("amber", "Theme: Candlelight Eye-Care (dark)", "dark", None, "amber-night", None),
        ("mocha", "Theme: Catppuccin Mocha (dark)", "dark", None, "catppuccin-mocha", "Click · Catppuccin Mocha"),
        ("dark", "Theme: Flowie Dark (sumi-ink)", "dark", None, "flowie-dark", None),
    ]
    for tag, label, mode, lt, dt, custom_toast in theme_stops:
        d.theme(mode=mode, light_theme=lt, dark_theme=dt, caption=label, anim=233, hold=750, toast=custom_toast, tag=tag)

    d.rpc.call("shot.zoom", {"id": hero_id})
    d.wait_idle(min_wait=0.08)
    d.sidebar(
        open=True,
        width=272,
        expand=[hero_id],
        caption="Calm dark mode with the outline sidebar",
        anim=300,
        hold=550,
        toast=False,
    )

    outro_id = d.ensure_empty_bullet(hero_id)
    d.slash_pick("/quote", "Quote", hold_ms=350)
    d.type_text(
        "Flowie — Keyboard-first native outliner · Local SQLite · 250k+ Bullets · Quick Capture · MCP AI Ready · macOS · iOS · Web — flowie.org",
        caption="Typing closing ecosystem highlights",
        char_ms=42,
        final_ms=900,
        tag="outro_note",
    )
    d.clear_focus_if_any()
    d.cmd("nav.scroll_top")
    d.record_anim(d._next_slug("finale"), "Flowie — Keyboard-first native outliner (flowie.org)", 367, 2200)
