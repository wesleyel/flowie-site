#!/usr/bin/env python3
"""Generate the animated Flowie demo SVGs (pure SVG + CSS keyframes, no JS).

    python3 gen.py                  # every locale, into ../public/images/demo/
    python3 gen.py en /tmp/x.svg    # one locale, elsewhere

All animations share one timeline of T seconds; every keyframe is written in
seconds and converted to a percentage. Layout numbers are window points taken
from a real Flowie Light screenshot.
"""
import json
import os
import subprocess
import sys

from strings import STRINGS

HERE = os.path.dirname(os.path.abspath(__file__))
WANTED_PATH = os.path.join(HERE, "wanted.json")
if len(sys.argv) < 2:
    if os.path.exists(WANTED_PATH):
        os.remove(WANTED_PATH)
    for name in STRINGS:
        subprocess.run([sys.executable, __file__, name], check=True)
    sys.exit()
LOCALE = sys.argv[1]
S = STRINGS[LOCALE]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "..", "public", "images", "demo", f"flowie-demo-{LOCALE}.svg")
T = 18.0

# ---------------------------------------------------------------- measuring
# Fallback measuring fonts (macOS). PingFang lives under a hashed AssetsV2 path; override with FLOWIE_PINGFANG.
PF = os.environ.get("FLOWIE_PINGFANG") or next(iter(__import__("glob").glob(
    "/System/Library/AssetsV2/com_apple_MobileAsset_Font*/*.asset/AssetData/PingFang.ttc")), "")
SF = "/System/Library/Fonts/SFNS.ttf"
_fonts = {}
# Optional browser-measured widths: {"size|weight|text": width}
MEASURED = {}
_mpath = os.path.join(HERE, "measured.json")
if os.path.exists(_mpath):
    MEASURED = json.load(open(_mpath))
WANTED = set()


def _font(kind, size, weight):
    from PIL import ImageFont  # only needed for strings missing from measured.json

    key = (kind, size, weight)
    if key not in _fonts:
        if kind == "pf":
            idx = {400: 3, 500: 7, 600: 11}[weight]
            _fonts[key] = ImageFont.truetype(PF, size, index=idx)
        else:
            f = ImageFont.truetype(SF, size)
            f.set_variation_by_name({400: "Regular", 500: "Medium", 600: "Semibold"}[weight])
            _fonts[key] = f
    return _fonts[key]


def width(s, size=15, weight=400):
    key = f"{size}|{weight}|{s}"
    WANTED.add(key)
    if key in MEASURED:
        return MEASURED[key]
    w = 0.0
    for ch in s:
        kind = "pf" if ord(ch) >= 0x2E80 else "sf"
        w += _font(kind, size, weight).getlength(ch)
    return w


# ---------------------------------------------------------------- animation
CSS = []
_n = [0]
EASE = "cubic-bezier(.22,1,.36,1)"


def pct(t):
    return f"{max(0.0, min(100.0, t / T * 100)):.3f}%"


def anim(frames, lin=False, box=None, origin=None):
    """frames: [(t, {prop: value})]. Returns a class name.

    Values hold until the next keyframe; first frame is extended to 0%, last to 100%.
    """
    _n[0] += 1
    name = f"a{_n[0]}"
    frames = sorted(frames, key=lambda f: f[0])
    if frames[0][0] > 0:
        frames = [(0, frames[0][1])] + frames
    if frames[-1][0] < T:
        frames = frames + [(T, frames[-1][1])]
    body = "".join(
        f"{pct(t)}{{{';'.join(f'{k}:{v}' for k, v in props.items())}}}" for t, props in frames
    )
    rule = f"@keyframes {name}{{{body}}}.{name}{{animation-name:{name}"
    if lin:
        rule += ";animation-timing-function:linear"
    if box:
        rule += f";transform-box:{box}"
    if origin:
        rule += f";transform-origin:{origin}"
    CSS.append(rule + "}")
    return f"f {name}"


def tr(x=0, y=0, s=None, r=None):
    v = f"translate({x:.2f}px,{y:.2f}px)"
    if s is not None:
        v += f" scale({s})"
    if r is not None:
        v += f" rotate({r}deg)"
    return v


def hold(t0, t1, a, b, gap=0.04):
    """Snap from props a to props b at t1 (with a held since t0)."""
    return [(t0, a), (t1, a), (t1 + gap, b)]


# ---------------------------------------------------------------- palette (Flowie Light)
C = dict(
    bg="#fcfaf5", side="#f2efe6", text="#34382f", muted="#64665c", faint="#8c8f83",
    accent="#32634f", on_accent="#fffdf8", bullet="#34382fb8", ring="#34382f1c", guide="#d8dcd3",
    border="#34382f1f", tag_bg="#34382f10", mention_bg="#32634f24", date="#94491e", date_bg="#f2e8df",
    mark="#f7c54759", hover="#34382f0b", selected="#f5f5ef", star="#94491e", red="#ab302a",
    green="#2b6b48", sun="#d78a51", shore="#416e5b", track="#34382f1f",
)
FONT = ('-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB",'
        '"Microsoft YaHei","Noto Sans CJK SC","Segoe UI",sans-serif')

# ---------------------------------------------------------------- timeline (seconds)
ENTER_KEY, ENTER = 0.62, 0.9
TYPE1, TYPE2 = 1.35, 2.3
TYPE1_DT, TYPE2_DT = (TYPE2 - TYPE1 - 0.1) / len(S["typed"]), 0.16
CHIP = 3.0
TAB_KEY, OUTDENT = 4.05, 4.35
HIDE_CARET = 5.7
PTR_IN, PTR_AT_CHECK, CLICK1 = 5.9, 6.85, 7.05
PTR_GO2, PTR_AT_CHEV, CLICK2 = 8.4, 9.2, 9.6
COLLAPSE = 9.75
PTR_AWAY, PTR_OUT = 10.9, 11.9
FADE_OUT, RESET, FADE_IN = 15.9, 16.55, 16.75
CAPS = [(0, 3.9), (3.9, 5.8), (5.8, 8.3), (8.3, 16.2)]
STILL = 5  # the frame shown when the reader prefers reduced motion

# ---------------------------------------------------------------- layout helpers
W, H = 1120, 660
SIDE = 240
ROW = 30


def bx(level):  # bullet centre x
    return 297 + 24 * level


def tx(level):  # text start x
    return 312 + 24 * level


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=15, weight=400, fill=C["text"], extra=""):
    return (f'<text x="{x:.2f}" y="{y:.2f}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}"{extra}>{esc(s)}</text>')


def baseline(cy, size):
    return cy + size * 0.36


# Lucide icons (ISC), the ones the app uses, on a 24-unit grid.
ICONS = {
    "panel": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    "left": '<path d="m15 18-6-6 6-6"/>',
    "right": '<path d="m9 18 6-6-6-6"/>',
    "down": '<path d="m6 9 6 6 6-6"/>',
    "search": '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    "page": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM14 2v5a1 1 0 0 0 1 1h5M10 9H8M16 13H8M16 17H8"/>',
    "house": '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    "star": '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    "calendar": '<path d="M8 2v3M16 2v3M3 9h18"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
    "days": '<path d="M8 2v3M16 2v3M3 9h18M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
    "link": '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    "settings": '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    "trash": '<path d="M10 11v6M14 11v6M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    "command": '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    "expand": '<path d="M3 5h8M3 12h8M3 19h8M15 8l3-3 3 3M15 16l3 3 3-3"/>',
    "fold": '<path d="M3 5h8M3 12h8M3 19h8M15 5l3 3 3-3M15 19l3-3 3 3"/>',
}


def icon(name, cx, cy, size, color=C["muted"], fill="none"):
    k = size / 24
    return (f'<g transform="translate({cx - size / 2:.2f},{cy - size / 2:.2f}) scale({k:.4f})" fill="{fill}" stroke="{color}" '
            f'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</g>')


CHIPS = {"tag": ("muted", "tag_bg"), "mention": ("accent", "mention_bg")}


def segs_svg(segs, x, cy, struck=False, size=15):
    """Lay out inline segments; returns (svg, end_x)."""
    out = []
    y = baseline(cy, size)
    for kind, s in segs:
        w = width(s, size, 600 if kind == "bold" else 400)
        if kind in CHIPS:
            col, bg = (C[k] for k in CHIPS[kind])
            out.append(f'<rect x="{x+1:.2f}" y="{cy-9.5:.2f}" width="{w+6:.2f}" height="19" rx="5" fill="{bg}"/>')
            out.append(text(x + 4, y, s, size, 400, col))
            x += w + 8
        elif kind == "date":
            out.append(f'<rect x="{x+1:.2f}" y="{cy-9.5:.2f}" width="{w+19:.2f}" height="19" rx="5" fill="{C["date_bg"]}"/>')
            out.append(icon("calendar", x + 9.5, cy - 0.8, 11, C["date"]))
            out.append(text(x + 18, y, s, size, 400, C["date"]))
            x += w + 21.5
        elif kind == "mark":
            out.append(f'<rect x="{x:.2f}" y="{cy-9.5:.2f}" width="{w+4:.2f}" height="19" rx="5" fill="{C["mark"]}"/>')
            out.append(text(x + 2, y, s, size))
            x += w + 4
        else:
            col = C["muted"] if struck else C.get(kind, C["text"])
            out.append(text(x, y, s, size, 600 if kind == "bold" else 400, col))
            x += w
    return "".join(out), x


CHECK_PATH = "M-3.8 0.2 L-1.2 2.8 L4 -2.7"


def checkbox(level, cy, checked):
    x = bx(level) - 8
    if checked:
        return (f'<rect x="{x}" y="{cy-8}" width="16" height="16" rx="4" fill="{C["accent"]}"/>'
                f'<path d="{CHECK_PATH}" transform="translate({x+8},{cy})" fill="none" stroke="{C["on_accent"]}" '
                f'stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>')
    return f'<rect x="{x+0.6}" y="{cy-7.4}" width="14.8" height="14.8" rx="3.8" fill="none" stroke="{C["muted"]}" stroke-width="1.2"/>'


def row_svg(level, kind, segs, cy, checked=False):
    out = []
    if kind == "heading":
        out.append(f'<circle cx="{bx(level)}" cy="{cy}" r="4" fill="{C["text"]}"/>')
        out.append(text(tx(level), baseline(cy, 18), segs[0][1], 18, 600))
        return "".join(out)
    if kind == "check":
        out.append(checkbox(level, cy, checked))
    else:
        out.append(f'<circle cx="{bx(level)}" cy="{cy}" r="3" fill="{C["bullet"]}"/>')
    svg, end = segs_svg(segs, tx(level), cy, struck=checked)
    out.append(svg)
    if checked:
        out.append(f'<line x1="{tx(level)}" x2="{end}" y1="{cy+0.5}" y2="{cy+0.5}" stroke="{C["muted"]}" stroke-width="1"/>')
    return "".join(out)


def rail(level, y1, y2, color=C["guide"]):
    return f'<rect x="{bx(level)-0.5}" y="{y1}" width="1" height="{y2-y1}" fill="{color}"/>'


def g(content, cls=None, attrs=""):
    c = f' class="{cls}"' if cls else ""
    return f"<g{c}{attrs}>{content}</g>"


def visible(*spans, fade=0.2):
    """Opacity 1 inside each (start, end) span; None runs to that edge of the loop."""
    on, off = {"opacity": 1}, {"opacity": 0}
    fr = [(0, on if any(a is None for a, _ in spans) else off)]
    for a, b in spans:
        if a is not None:
            fr += [(a, off), (a + fade, on)]
        if b is not None:
            fr += [(b, on), (b + (0.03 if b == RESET else fade), off)]
    return anim(fr)


def shift_track(dy_collapse=0):
    """Rows below the insert point: down one row at ENTER, up by the folded rows at COLLAPSE."""
    a = {"transform": tr(0, 0)}
    b = {"transform": tr(0, ROW)}
    c = {"transform": tr(0, ROW + dy_collapse)}
    fr = [(0, a), (ENTER, a), (ENTER + 0.28, b)]
    if dy_collapse:
        fr += [(COLLAPSE + 0.05, b), (COLLAPSE + 0.5, c)]
    fr += [(RESET, fr[-1][1]), (RESET + 0.03, a)]
    return anim(fr)


doc = []  # page content (fades during reset)

# Title
doc.append(text(312, 73, S["title"], 25, 700))
doc.append(icon("link", W - 70, 63, 13) + text(W - 59, baseline(63, 12), "1", 12, 500, C["muted"]))

# ---- first block: milestones
MOBILE, NEW = 267, 297
doc.append(rail(0, 125, 312) + g(rail(0, 312, 342), visible((ENTER + 0.1, RESET))))
doc.append(rail(1, 217, 282) + g(rail(1, 282, 312), visible((ENTER + 0.1, OUTDENT))))
# The branch being edited is drawn in the accent colour, down to the caret's row.
doc.append(g(rail(0, 125, 222, C["accent"]) + g(rail(1, 217, 282, C["accent"]), visible((None, OUTDENT), (FADE_IN, None)))
             + g(rail(1, 282, 312, C["accent"]), visible((ENTER + 0.1, OUTDENT))) + g(rail(0, 222, 312, C["accent"]), visible((OUTDENT, RESET))),
             visible((None, HIDE_CARET), (FADE_IN, None)), ' fill-opacity=".5" opacity=".5"'))
doc.append(row_svg(0, "heading", [("t", S["milestones"])], 115.5))
doc.append(f'<circle class="{visible((None, HIDE_CARET), (FADE_IN, None))}" cx="{bx(0)}" cy="115.5" r="4" fill="{C["accent"]}"/>')
doc.append(row_svg(1, "check", S["colors"], 147, checked=True))
doc.append(row_svg(1, "check", S["wireframes"], 177, checked=True))
doc.append(row_svg(1, "check", S["rebuild"], 207))
doc.append(row_svg(2, "check", S["hero"], 237, checked=True))


def progress(cy, states):
    """The to-do meter at the right of a row. states: [(from, done, total)]."""
    x, w = W - 158, 56
    fr, out = [], []
    for i, (t, done, total) in enumerate(states):
        k = {"transform": f"scaleX({done / total:.4f})"}
        fr += [(t, fr[-1][1])] if i else []
        fr.append((t + (0.3 if i else 0), k))
        end = states[i + 1][0] if i + 1 < len(states) else None
        spans = [(None, end), (RESET, None)] if i == 0 else [(t, end or RESET)]
        label = f"{done} / {total}"
        out.append(text(W - 49, baseline(cy, 12), label, 12, 400, C["muted"], f' text-anchor="end" class="{visible(*spans, fade=0.05)}"'))
    fr += [(RESET, fr[-1][1]), (RESET + 0.03, fr[0][1])]
    cls = anim(fr, box="fill-box", origin="left center")
    return (f'<rect x="{x}" y="{cy-1.5}" width="{w}" height="3" rx="1.5" fill="{C["track"]}"/>'
            f'<rect class="{cls}" x="{x}" y="{cy-1.5}" width="{w}" height="3" rx="1.5" fill="{C["accent"]}"/>' + "".join(out))


doc.append(progress(115.5, [(0, 3, 6), (ENTER + 0.1, 3, 7), (CLICK1 + 0.15, 4, 7)]))
doc.append(progress(207, [(0, 1, 2), (ENTER + 0.1, 1, 3), (OUTDENT + 0.1, 1, 2), (CLICK1 + 0.15, 2, 2)]))

# ---- the row checked off at CLICK1
cy = MOBILE
mobile = S["mobile"]
mw = width(mobile)
fill_cls = anim([(0, {"opacity": 0, "transform": "scale(.6)"}), (CLICK1 + 0.08, {"opacity": 0, "transform": "scale(.6)"}),
                 (CLICK1 + 0.2, {"opacity": 1, "transform": "scale(1.12)"}), (CLICK1 + 0.4, {"opacity": 1, "transform": "scale(1)"}),
                 (RESET, {"opacity": 1, "transform": "scale(1)"}), (RESET + 0.03, {"opacity": 0, "transform": "scale(.6)"})],
                box="fill-box", origin="center")
stroke_cls = anim([(0, {"stroke-dashoffset": 14}), (CLICK1 + 0.18, {"stroke-dashoffset": 14}),
                   (CLICK1 + 0.45, {"stroke-dashoffset": 0}), (RESET, {"stroke-dashoffset": 0}),
                   (RESET + 0.03, {"stroke-dashoffset": 14})], lin=True)
strike_cls = anim([(0, {"transform": "scaleX(0)"}), (CLICK1 + 0.2, {"transform": "scaleX(0)"}),
                   (CLICK1 + 0.55, {"transform": "scaleX(1)"}), (RESET, {"transform": "scaleX(1)"}),
                   (RESET + 0.03, {"transform": "scaleX(0)"})], box="fill-box", origin="left center")
doc.append(
    checkbox(2, cy, False)
    + f'<g class="{fill_cls}"><rect x="{bx(2)-8}" y="{cy-8}" width="16" height="16" rx="4" fill="{C["accent"]}"/></g>'
    + f'<g transform="translate({bx(2)},{cy})"><path class="{stroke_cls}" d="{CHECK_PATH}" fill="none" stroke="{C["on_accent"]}" '
      f'stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="14"/></g>'
    + text(tx(2), baseline(cy, 15), mobile, extra=f' class="{visible((None, CLICK1 + 0.15), (RESET, None))}"')
    + text(tx(2), baseline(cy, 15), mobile, fill=C["muted"], extra=f' class="{visible((CLICK1 + 0.15, RESET))}"')
    + f'<rect class="{strike_cls}" x="{tx(2)}" y="{cy}" width="{mw:.2f}" height="1" fill="{C["muted"]}"/>'
)

# ---- the new row (typed): appears at ENTER on level 2, outdents at OUTDENT
new_x = anim([(0, {"transform": tr(0, 0)}), (OUTDENT, {"transform": tr(0, 0)}), (OUTDENT + 0.25, {"transform": tr(-24, 0)}),
              (RESET, {"transform": tr(-24, 0)}), (RESET + 0.03, {"transform": tr(0, 0)})])
chars1, chars2 = S["typed"], S["typed_tag"]
tag_x = tx(2) + width(chars1)
y = baseline(NEW, 15)
strokes = []  # (time, x, x after, character, in the tag)
for s, x0, t0, dt, in_tag in ((chars1, tx(2), TYPE1, TYPE1_DT, False), (chars2, tag_x, TYPE2, TYPE2_DT, True)):
    for i, ch in enumerate(s):
        # Prefix widths keep the kerning of the whole string.
        strokes.append((t0 + i * dt, x0 + (width(s[:i]) if i else 0), x0 + width(s[:i + 1]), ch, in_tag))
end_x = strokes[-1][2]

typed, raw_tag = [], []
for t, x, _, ch, in_tag in strokes:
    if ch != " ":
        (raw_tag if in_tag else typed).append(text(x, y, ch, extra=f' class="{visible((t, RESET), fade=0.03)}"'))
# The raw "#tag" fades out as its chip fades in.
tw = width(chars2)
typed.append(g("".join(raw_tag), visible((None, CHIP), (RESET, None))))
chip_cls = anim([(0, {"opacity": 0, "transform": "scale(.85)"}), (CHIP, {"opacity": 0, "transform": "scale(.85)"}),
                 (CHIP + 0.22, {"opacity": 1, "transform": "scale(1.06)"}), (CHIP + 0.4, {"opacity": 1, "transform": "scale(1)"}),
                 (RESET, {"opacity": 1, "transform": "scale(1)"}), (RESET + 0.03, {"opacity": 0, "transform": "scale(.85)"})],
                box="fill-box", origin="center")
typed.append(f'<rect class="{chip_cls}" x="{tag_x+1:.2f}" y="{NEW-9.5}" width="{tw+6:.2f}" height="19" rx="5" fill="{C["tag_bg"]}"/>')
typed.append(text(tag_x + 4, y, chars2, fill=C["muted"], extra=f' class="{visible((CHIP, RESET))}"'))
doc.append(g(g(checkbox(2, NEW, False) + "".join(typed), new_x), visible((ENTER + 0.05, RESET))))

# ---- rows below the insert point
doc.append(g(row_svg(1, "check", S["launch"], 297), shift_track()))

# Second block: its heading (hover chevron, ring once folded) and the children that fold
MEET = 335.5
chev_rot = anim([(0, {"transform": "rotate(90deg)"}), (COLLAPSE, {"transform": "rotate(90deg)"}),
                 (COLLAPSE + 0.3, {"transform": "rotate(0deg)"}), (RESET, {"transform": "rotate(0deg)"}),
                 (RESET + 0.03, {"transform": "rotate(90deg)"})], box="fill-box", origin="center")
ring_cls = anim([(0, {"opacity": 0, "transform": "scale(.4)"}), (COLLAPSE + 0.1, {"opacity": 0, "transform": "scale(.4)"}),
                 (COLLAPSE + 0.4, {"opacity": 1, "transform": "scale(1)"}), (RESET, {"opacity": 1, "transform": "scale(1)"}),
                 (RESET + 0.03, {"opacity": 0, "transform": "scale(.4)"})], box="fill-box", origin="center")
doc.append(g(
    f'<circle class="{ring_cls}" cx="{bx(0)}" cy="{MEET}" r="9" fill="{C["ring"]}"/>'
    + row_svg(0, "heading", [("t", S["meetings"])], MEET)
    + f'<g class="{visible((PTR_AT_CHEV - 0.15, PTR_AWAY + 0.2))}"><g transform="translate({bx(0)-17},{MEET})"><path class="{chev_rot}" '
      f'd="M-1.8 -4 L2.2 0 L-1.8 4" fill="none" stroke="{C["muted"]}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g></g>',
    shift_track()))

kids = [rail(0, 355, 562), rail(1, 387, 472), rail(1, 507, 562)]
for i, (level, kind, segs) in enumerate(S["meeting_rows"]):
    kids.append(row_svg(level, kind, segs, 367 + ROW * i))
a, b = {"transform": tr(0, 0), "opacity": 1}, {"transform": tr(0, ROW), "opacity": 1}
c = {"transform": tr(0, ROW / 2), "opacity": 0}
doc.append(g("".join(kids), anim([(0, a), (ENTER, a), (ENTER + 0.28, b), (COLLAPSE, b), (COLLAPSE + 0.35, c), (RESET, c), (RESET + 0.03, a)])))

# Third and fourth blocks, brought into view by the fold
later = [rail(0, 605, 692), row_svg(0, "heading", [("t", S["questions"])], 585.5)]
later.append(row_svg(1, "bullet", S["redirect"], 617))
later.append(row_svg(1, "bullet", S["pricing"], 647))
later.append(f'<rect x="330" y="665" width="2" height="24" fill="{C["border"]}"/>' + text(342, baseline(677, 15), S["quote"], fill=C["muted"]))
later += [rail(0, 735, 792), row_svg(0, "heading", [("t", S["ideas"])], 715.5)]
later.append(row_svg(1, "bullet", S["shared"], 747))
later.append(row_svg(1, "bullet", S["review"], 777))
doc.append(g("".join(later), shift_track(-len(S["meeting_rows"]) * ROW)))

# ---- current-line highlight + caret
hl_a = {"transform": tr(0, 0), "opacity": 1}
hl_b = {"transform": tr(0, ROW), "opacity": 1}
hl_c = {"transform": tr(0, ROW), "opacity": 0}
hl_cls = anim([(0, hl_a), (ENTER, hl_a), (ENTER + 0.2, hl_b), (HIDE_CARET, hl_b), (HIDE_CARET + 0.3, hl_c),
               (RESET, hl_c), (RESET + 0.03, {"transform": tr(0, 0), "opacity": 0}), (FADE_IN, hl_a)])
highlight = f'<rect class="{hl_cls}" x="268" y="{MOBILE-15}" width="{W-296}" height="30" rx="5" fill="{C["hover"]}"/>'


def caret_at(x, cy, on=1):
    return {"transform": tr(x, cy), "opacity": on}


cx0, chip_end = tx(2) + mw + 0.5, end_x + 8
caret_fr = [(0, caret_at(cx0, MOBILE)), (ENTER, caret_at(cx0, MOBILE)), (ENTER + 0.05, caret_at(tx(2), NEW))]
for t, x, after, _, _ in strokes:
    caret_fr += [(t, caret_at(x, NEW)), (t + 0.03, caret_at(after, NEW))]
caret_fr += [(CHIP, caret_at(end_x, NEW)), (CHIP + 0.25, caret_at(chip_end, NEW)), (OUTDENT, caret_at(chip_end, NEW)),
             (OUTDENT + 0.25, caret_at(chip_end - 24, NEW)), (HIDE_CARET, caret_at(chip_end - 24, NEW)),
             (HIDE_CARET + 0.2, caret_at(chip_end - 24, NEW, 0)), (RESET, caret_at(cx0, MOBILE, 0)), (FADE_IN, caret_at(cx0, MOBILE))]
CSS.append("@keyframes blink{0%,55%{opacity:1}56%,100%{opacity:0}}.blink{animation:blink 1.06s step-end infinite}")
caret = f'<g class="{anim(caret_fr, lin=True)}"><rect class="blink" x="0" y="-9" width="1.8" height="18" fill="{C["accent"]}"/></g>'


# ---- key caps
def keycap(label, x, y, t0, t1):
    w = width(label, 13, 500) + 22
    cls = anim([(0, {"opacity": 0, "transform": "translateY(4px) scale(.92)"}), (t0, {"opacity": 0, "transform": "translateY(4px) scale(.92)"}),
                (t0 + 0.2, {"opacity": 1, "transform": "translateY(0) scale(1)"}), (t1, {"opacity": 1, "transform": "translateY(0) scale(1)"}),
                (t1 + 0.3, {"opacity": 0, "transform": "translateY(-3px) scale(.96)"})], box="fill-box", origin="center")
    return (f'<g class="{cls}"><rect x="{x}" y="{y-14}" width="{w:.1f}" height="28" rx="7" fill="{C["on_accent"]}" stroke="{C["border"]}" '
            f'filter="url(#kshadow)"/>' + text(x + 11, baseline(y, 13), label, 13, 500, C["muted"]) + "</g>")


keys = keycap("↩ Return", 620, MOBILE, ENTER_KEY - 0.2, ENTER + 0.55) + keycap("⇧ Shift  ⇥ Tab", 620, NEW, TAB_KEY - 0.2, OUTDENT + 0.7)

# ---- pointer
PTR = ("M0 0 L0 16.6 L4.1 12.8 L6.7 18.9 L9.6 17.7 L7.1 11.8 L12.6 11.8 Z")
p_check = (bx(2) - 1, MOBILE + 1)
p_chev = (bx(0) - 17, MEET + ROW + 1)
p_start, p_end = (680, 395), (620, 380)
ptr_cls = anim([(0, {"transform": tr(*p_start), "opacity": 0}), (PTR_IN, {"transform": tr(*p_start), "opacity": 0}),
                (PTR_IN + 0.25, {"transform": tr(p_start[0] - 20, p_start[1] - 15), "opacity": 1}),
                (PTR_AT_CHECK, {"transform": tr(*p_check), "opacity": 1}), (PTR_GO2, {"transform": tr(*p_check), "opacity": 1}),
                (PTR_AT_CHEV, {"transform": tr(*p_chev), "opacity": 1}), (PTR_AWAY, {"transform": tr(*p_chev), "opacity": 1}),
                (PTR_OUT - 0.3, {"transform": tr(*p_end), "opacity": 1}), (PTR_OUT, {"transform": tr(*p_end), "opacity": 0})])
click_fr = [(0, {"transform": "scale(1)"})]
for tc in (CLICK1, CLICK2):
    click_fr += [(tc - 0.05, {"transform": "scale(1)"}), (tc + 0.07, {"transform": "scale(.84)"}), (tc + 0.22, {"transform": "scale(1)"})]
ripple = []
for tc, (px_, py_) in ((CLICK1, p_check), (CLICK2, p_chev)):
    rc = anim([(0, {"opacity": 0, "transform": "scale(.3)"}), (tc, {"opacity": 0, "transform": "scale(.3)"}),
               (tc + 0.05, {"opacity": .55, "transform": "scale(.5)"}), (tc + 0.5, {"opacity": 0, "transform": "scale(1.4)"})],
              box="fill-box", origin="center")
    ripple.append(f'<circle class="{rc}" cx="{px_}" cy="{py_}" r="13" fill="{C["accent"]}" fill-opacity=".25"/>')
pointer = ("".join(ripple) + f'<g class="{ptr_cls}"><g class="{anim(click_fr)}"><path d="{PTR}" fill="#111" stroke="#fff" '
           f'stroke-width="1.3" stroke-linejoin="round" filter="url(#pshadow)"/></g></g>')

# ---------------------------------------------------------------- sidebar
# The app's own landscape (crates/flowie-ui/src/components/landscape.rs), 260×112 units.
LANDSCAPE = (
    f'<circle cx="178" cy="31" r="15" fill="{C["sun"]}" opacity=".74"/>'
    f'<path fill="{C["side"]}" opacity=".8" d="M128 27h55l-33 2Zm45 10 23-2h29Z"/>'
    f'<path fill="none" stroke="{C["accent"]}" d="M66 32q4 0 6 3 1-4 5-5m6-8q3 1 4 3 2-4 5-4m-5 16q4 0 5 3 1-3 5-4"/>'
    f'<g fill="{C["accent"]}"><path opacity=".12" d="M0 47l18-4 28 7 9-2 39 12 18-5 14 2 22-10 16-3 17 6 19-11 7 2 22-12 10 2 21-9v90H0Z"/>'
    '<path opacity=".2" d="M0 35l23 13 7-1 21 6 14 9 12-1 39 10 35-8 30-2 33-14 24-2 22-9v76H0Z"/>'
    '<path opacity=".35" d="M0 50l12 6 24 3 23 11 40 4 15 5 63 1-35 5H0Zm260-4-28 15-17-3-30 11-58 5 81 6 52-6Z"/>'
    '<path opacity=".65" d="M0 64l29 9 8-2 42 17 39 5 8 3-79 16H0Zm260-4-20 2-19 11-37 5-17 6 37 3 22 8-91 17h125Z"/></g>'
    f'<path fill="none" stroke="{C["side"]}" opacity=".72" d="M112 87h58m-20 4h38m-53 7h33m-51 4h29"/>'
    f'<path fill="{C["shore"]}" d="M0 112V85l9 2 3-8 2 5 3-13 4 15 2-8 3 12 35 11 9-1 17 5Q118 109.5 148 109.5Q178 109.5 204 106L225 97L233 88L236 92L239 76L241 82L244 69L248 87L260 81V112Z"/>'
)
DOCK = H - 36  # top of the tool dock under the landscape
ART = DOCK - 103


def label(y, s, x=38, weight=400, fill=C["muted"]):
    return text(x, baseline(y, 13), s, 13, weight, fill)


side = [f'<rect width="{SIDE}" height="{H}" fill="{C["side"]}"/>',
        icon("search", 23, 62, 14), label(62, S["search"], 36), text(206, baseline(62, 11), "⌘K", 11, 400, C["muted"])]
y = 101
side += [icon("down", 24, y, 12), label(y, S["starred"], weight=600)]
for s in S["starred_pages"]:
    y += ROW
    side += [icon("page", 23.5, y, 13), label(y, s)]
y += ROW
side += [icon("down", 24, y, 12), label(y, S["outline"], weight=600), icon("expand", 188, y, 14), icon("fold", 214, y, 14)]
y += ROW
side += [icon("house", 24, y, 14), label(y, S["home"])]
y += ROW
side += [icon("down", 24, y, 12), label(y, S["research"]), icon("star", 217.5, y, 13)]
side.append(f'<rect x="24" y="{y+9}" width="1" height="{ROW*len(S["research_pages"])-9}" fill="{C["guide"]}"/>')
for s in S["research_pages"]:
    y += ROW
    side += [f'<circle cx="40" cy="{y}" r="2" fill="{C["muted"]}"/>', label(y, s, 54)]
y += ROW
side += [f'<rect x="8" y="{y-14}" width="{SIDE}" height="28" rx="5" fill="{C["selected"]}"/>',
         f'<rect x="{SIDE-2}" y="{y-10}" width="2" height="20" fill="{C["accent"]}"/>',
         icon("down", 24, y, 12), label(y, S["title"], weight=600, fill=C["text"]), icon("star", 217.5, y, 13, C["star"])]
side.append(f'<rect x="24" y="{y+9}" width="1" height="{ART-y-9}" fill="{C["guide"]}"/>')
for s in (S["milestones"], S["meetings"]):
    y += ROW
    side += [icon("right", 40, y, 12), label(y, s, 54)]
# Rows below the fold fade into the landscape's sky.
side = (f'<g clip-path="url(#sclip)">{"".join(side)}</g>'
        f'<rect y="{ART-44}" width="{SIDE}" height="44" fill="url(#sfade)"/>'
        f'<rect y="{ART}" width="{SIDE}" height="{H-ART}" fill="{C["side"]}"/>'
        f'<g transform="translate(0,{ART}) scale({SIDE/260:.5f},{103/112:.5f})">{LANDSCAPE}</g>'
        f'<rect y="{DOCK-.5}" width="{SIDE}" height="{H-DOCK+.5}" fill="{C["shore"]}"/>'
        + "".join(icon(n, x, H - 18, 13, "#d3dcd3") for n, x in (("settings", 21), ("trash", 50), ("calendar", 79), ("command", 108))))

# ---------------------------------------------------------------- top bar
crumb = width(S["home"], 13)
topbar = ("".join(f'<circle cx="{x}" cy="19" r="6" fill="{c}"/>' for x, c in ((20, "#ff5f57"), (40, "#febc2e"), (60, "#28c840")))
          + icon("panel", 90, 19, 16) + icon("left", 120, 19, 16) + icon("right", 150, 19, 16)
          + text(272, baseline(19, 13), S["home"], 13, 400, C["muted"]) + icon("right", 272 + crumb + 10, 19, 10)
          + text(272 + crumb + 20, baseline(19, 13), S["title"], 13)
          + icon("star", W - 67, 19, 14, C["star"], C["star"]) + icon("days", W - 35, 19, 15))

# reset cross-fade of the page content
page_fade = anim([(0, {"opacity": 1}), (FADE_OUT, {"opacity": 1}), (RESET - 0.1, {"opacity": 0}),
                  (FADE_IN, {"opacity": 0}), (FADE_IN + 0.7, {"opacity": 1})])

window = (
    f'<g transform="translate(80,44)">'
    f'<rect width="{W}" height="{H}" rx="13" fill="{C["bg"]}" filter="url(#wshadow)"/>'
    f'<g clip-path="url(#wclip)">'
    + side + topbar
    + g(highlight + "".join(doc) + caret + keys + pointer, page_fade)
    + "</g>"
    f'<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="12.5" fill="none" stroke="#34382f33"/>'
    "</g>"
)

# ---------------------------------------------------------------- captions
caps = []
cw = W / 4
for i, ((t0, t1), s) in enumerate(zip(CAPS, S["captions"])):
    on, off = {"opacity": 1}, {"opacity": .45}
    fr = [(0, on if t0 == 0 else off)]
    if t0 > 0:
        fr += [(t0 - 0.05, off), (t0 + 0.25, on)]
    fr += [(t1 - 0.05, on), (t1 + 0.25, off)]
    if i == 0:
        fr += [(FADE_IN, off), (FADE_IN + 0.4, on)]
    x = 80 + cw * i + 28
    caps.append(g(f'<rect x="{x}" y="752" width="20" height="20" rx="5" fill="{C["accent"]}" fill-opacity=".12"/>'
                  + text(x + 10, 766.5, str(i + 1), 12, 600, C["accent"], ' text-anchor="middle"')
                  + text(x + 30, 767, s, 14, 500, C["text"]), anim(fr)))
    # progress bar under each caption
    bar = anim([(0, {"transform": "scaleX(0)", "opacity": 1}), (t0, {"transform": "scaleX(0)", "opacity": 1}), (t1, {"transform": "scaleX(1)", "opacity": 1}),
                (t1 + 0.2, {"transform": "scaleX(1)", "opacity": 1}), (t1 + 0.6, {"transform": "scaleX(1)", "opacity": 0}),
                (T, {"transform": "scaleX(0)", "opacity": 0})], lin=True, box="fill-box", origin="left center")
    caps.append(f'<rect x="{x}" y="782" width="{cw-56}" height="2" rx="1" fill="{C["border"]}"/>')
    caps.append(f'<rect class="{bar}" x="{x}" y="782" width="{cw-56}" height="2" rx="1" fill="{C["accent"]}"/>')

# ---------------------------------------------------------------- assemble
svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 810" width="1280" height="810" role="img" aria-label="{esc(S["alt"])}">
<!-- Generated by svg-demo/gen.py: pure SVG + CSS keyframes, one {T:g}s timeline. Icons: Lucide (ISC). -->
<defs>
<linearGradient id="bgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5f2ea"/><stop offset=".55" stop-color="#eef4ef"/><stop offset="1" stop-color="#f3efe4"/></linearGradient>
<linearGradient id="sfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{C["side"]}" stop-opacity="0"/><stop offset="1" stop-color="{C["side"]}"/></linearGradient>
<clipPath id="wclip"><rect width="{W}" height="{H}" rx="13"/></clipPath>
<clipPath id="sclip"><rect width="{SIDE}" height="{ART}"/></clipPath>
<filter id="wshadow" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#1f3a2c" flood-opacity=".16"/><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".06"/></filter>
<filter id="kshadow" x="-20%" y="-30%" width="140%" height="170%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000" flood-opacity=".1"/></filter>
<filter id="pshadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1" stdDeviation="1" flood-color="#000" flood-opacity=".3"/></filter>
</defs>
<style>
text{{font-family:{FONT};white-space:pre}}
.f{{animation-duration:{T:g}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:{EASE}}}
{chr(10).join(CSS)}
@media (prefers-reduced-motion:reduce){{.f{{animation-play-state:paused;animation-delay:-{STILL}s}}.blink{{animation:none}}}}
</style>
<rect width="1280" height="810" fill="url(#bgg)"/>
{window}
{"".join(caps)}
</svg>
"""
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    f.write(svg)
if os.path.exists(WANTED_PATH):
    with open(WANTED_PATH, encoding="utf-8") as f:
        WANTED |= set(json.load(f))
with open(WANTED_PATH, "w", encoding="utf-8") as f:
    json.dump(sorted(WANTED), f, ensure_ascii=False)
print(OUT, f"{len(svg)/1024:.1f} KB", f"{_n[0]} animations")
