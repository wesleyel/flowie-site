#!/usr/bin/env python3
"""Generate the animated Flowie demo SVG (pure SVG + CSS keyframes, no JS).

All animations share one timeline of T seconds; every keyframe is written in
seconds and converted to a percentage. Layout numbers are window points taken
from a real Flowie Light screenshot.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "public", "images", "demo", "flowie-demo-zh-CN.svg")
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
    bg="#f8f6f1", side="#f0ede6", text="#1f2328", muted="#5c626b", faint="#8e949e",
    accent="#1e6b8c", divider="#1f232817", border="#1f232821", bullet="#1f2328b8",
    ring="#1f23281c", guide="#1f232816", tag_bg="#1f232812", date="#1b7a6e",
    date_bg="#e1f1ee", mark="#f4d36b73", hover="#1f23280b", sel="#1e6b8c1f", star="#e3a425",
)
FONT = ('-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB",'
        '"Microsoft YaHei","Noto Sans CJK SC","Segoe UI",sans-serif')

# ---------------------------------------------------------------- timeline (seconds)
ENTER_KEY, ENTER = 0.62, 0.9
TYPE1, TYPE1_DT = 1.35, 0.13
TYPE2, TYPE2_DT = 2.3, 0.16
CHIP = 3.0
TAB_KEY, OUTDENT = 4.05, 4.35
HIDE_CARET = 5.7
PTR_IN, PTR_AT_CHECK, CLICK1 = 5.9, 6.85, 7.05
PTR_GO2, PTR_AT_CHEV, CLICK2 = 8.4, 9.2, 9.6
COLLAPSE = 9.75
PTR_AWAY, PTR_OUT = 10.9, 11.9
FADE_OUT, RESET, FADE_IN = 15.9, 16.55, 16.75
CAPS = [(0, 3.9), (3.9, 5.8), (5.8, 8.3), (8.3, 16.2)]
CAP_TEXT = ["回车新建，标签即时成形", "⇧Tab 调整层级", "点一下，勾选完成", "折叠分支，一屏纵览"]

# ---------------------------------------------------------------- layout helpers
ROW = 28


def bx(level):  # bullet centre x
    return 250.5 + 22.5 * level


def tx(level):  # text start x
    return 265 + 22.5 * level


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=15, weight=400, fill=C["text"], extra=""):
    return (f'<text x="{x:.2f}" y="{y:.2f}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}"{extra}>{esc(s)}</text>')


def baseline(cy, size):
    return cy + size * 0.36


def segs_svg(segs, x, cy, struck=False, size=15):
    """Lay out inline segments; returns (svg, end_x)."""
    out = []
    y = baseline(cy, size)
    for kind, s in segs:
        w = width(s, size)
        col = C["faint"] if struck else C["text"]
        if kind == "tag":
            out.append(f'<rect x="{x-3:.2f}" y="{cy-10.5:.2f}" width="{w+6:.2f}" height="21" rx="4" fill="{C["tag_bg"]}"/>')
            col = C["faint"] if struck else C["muted"]
        elif kind == "date":
            out.append(f'<rect x="{x-3:.2f}" y="{cy-10.5:.2f}" width="{w+6:.2f}" height="21" rx="4" fill="{C["date_bg"]}"/>')
            col = C["date"]
        elif kind == "mark":
            out.append(f'<rect x="{x-1:.2f}" y="{cy-10.5:.2f}" width="{w+2:.2f}" height="21" rx="3" fill="{C["mark"]}"/>')
        out.append(text(x, y, s, size, 400, col))
        x += w
    return "".join(out), x


CHECK_PATH = "M-3.6 0.2 L-1.1 2.7 L3.8 -2.6"


def checkbox(level, cy, checked):
    x = bx(level) - 8
    if checked:
        return (f'<rect x="{x}" y="{cy-7.5}" width="15" height="15" rx="3.5" fill="{C["accent"]}"/>'
                f'<path d="{CHECK_PATH}" transform="translate({x+7.5},{cy})" fill="none" stroke="#fff" '
                f'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>')
    return (f'<rect x="{x+0.5}" y="{cy-7}" width="14" height="14" rx="3.5" fill="#f4f2ed" '
            f'stroke="{C["border"]}"/>')


def row_svg(level, kind, segs, cy, checked=False):
    out = []
    if kind == "heading":
        out.append(f'<circle cx="{bx(level)}" cy="{cy}" r="3" fill="{C["bullet"]}"/>')
        out.append(text(tx(level), baseline(cy, 17), segs[0][1], 17, 600))
        return "".join(out)
    if kind == "check":
        out.append(checkbox(level, cy, checked))
    else:
        out.append(f'<circle cx="{bx(level)}" cy="{cy}" r="2.6" fill="{C["bullet"]}"/>')
    svg, end = segs_svg(segs, tx(level), cy, struck=checked)
    out.append(svg)
    if checked:
        out.append(f'<line x1="{tx(level)-1}" x2="{end+1}" y1="{cy+0.5}" y2="{cy+0.5}" stroke="{C["faint"]}" stroke-width="1.2"/>')
    return "".join(out)


def g(content, cls=None, attrs=""):
    c = f' class="{cls}"' if cls else ""
    return f"<g{c}{attrs}>{content}</g>"


# ---------------------------------------------------------------- document state
# Row positions: initial cy; shifts at ENTER (+28 below the insert point) and COLLAPSE.
def shift_track(dy_enter, dy_collapse=0, extra=None):
    a = {"transform": tr(0, 0)}
    b = {"transform": tr(0, dy_enter)}
    c = {"transform": tr(0, dy_enter + dy_collapse)}
    fr = [(0, a), (ENTER, a), (ENTER + 0.28, b)]
    if dy_collapse:
        fr += [(COLLAPSE + 0.05, b), (COLLAPSE + 0.5, c)]
    fr += [(RESET, fr[-1][1]), (RESET + 0.03, a)]
    return anim(fr)


doc = []  # page content (fades during reset)

# Title
doc.append(text(242.5, 112, "网站改版", 23, 600))

# ---- 里程碑 block
doc.append(row_svg(0, "heading", [("t", "里程碑")], 139))
doc.append(row_svg(1, "check", [("t", "确定配色与字体 "), ("tag", "#设计")], 168, checked=True))
doc.append(row_svg(1, "check", [("t", "首页线框图 —— "), ("tag", "@小林"), ("t", " 已确认")], 196, checked=True))
doc.append(row_svg(1, "check", [("t", "首页重做 "), ("tag", "@老王"), ("t", " —— "), ("date", "2026-12-11"), ("t", " 截止")], 224))
doc.append(row_svg(2, "check", [("t", "头图与标语")], 252, checked=True))

# Guides (scaleY from the top)
def guide(x, y1, y2, frames_h):
    h = y2 - y1
    fr = [(t, {"transform": f"scaleY({hh / h:.4f})"}) for t, hh in frames_h]
    cls = anim(fr, box="fill-box", origin="top")
    return f'<rect class="{cls}" x="{x-0.5}" y="{y1}" width="1" height="{h}" fill="{C["guide"]}"/>'


h0 = 320 - 151
doc.insert(1, guide(bx(0), 151, 320, [
    (0, h0), (ENTER, h0), (ENTER + 0.28, h0 + 28), (RESET, h0 + 28), (RESET + 0.03, h0)]))
h1 = 292 - 237
doc.insert(1, guide(bx(1), 237, 292, [
    (0, h1), (ENTER, h1), (ENTER + 0.28, h1 + 28), (OUTDENT, h1 + 28), (OUTDENT + 0.25, h1)]))

# ---- 移动端适配 (gets checked at CLICK1)
cy = 280
x0 = bx(2) - 8
mw = width("移动端适配")
box_unchecked = checkbox(2, cy, False)
fill_cls = anim([(0, {"opacity": 0, "transform": "scale(.6)"}), (CLICK1 + 0.08, {"opacity": 0, "transform": "scale(.6)"}),
                 (CLICK1 + 0.2, {"opacity": 1, "transform": "scale(1.12)"}), (CLICK1 + 0.4, {"opacity": 1, "transform": "scale(1)"}),
                 (RESET, {"opacity": 1, "transform": "scale(1)"}), (RESET + 0.03, {"opacity": 0, "transform": "scale(.6)"})],
                box="fill-box", origin="center")
stroke_cls = anim([(0, {"stroke-dashoffset": 14}), (CLICK1 + 0.18, {"stroke-dashoffset": 14}),
                   (CLICK1 + 0.45, {"stroke-dashoffset": 0}), (RESET, {"stroke-dashoffset": 0}),
                   (RESET + 0.03, {"stroke-dashoffset": 14})], lin=True)
txt_dark = anim(hold(0, CLICK1 + 0.15, {"opacity": 1}, {"opacity": 1}) + [(CLICK1 + 0.4, {"opacity": 0}),
                (RESET, {"opacity": 0}), (RESET + 0.03, {"opacity": 1})])
txt_faint = anim([(0, {"opacity": 0}), (CLICK1 + 0.15, {"opacity": 0}), (CLICK1 + 0.4, {"opacity": 1}),
                  (RESET, {"opacity": 1}), (RESET + 0.03, {"opacity": 0})])
strike_cls = anim([(0, {"transform": "scaleX(0)"}), (CLICK1 + 0.2, {"transform": "scaleX(0)"}),
                   (CLICK1 + 0.55, {"transform": "scaleX(1)"}), (RESET, {"transform": "scaleX(1)"}),
                   (RESET + 0.03, {"transform": "scaleX(0)"})], box="fill-box", origin="left center")
doc.append(
    box_unchecked
    + f'<g class="{fill_cls}"><rect x="{x0}" y="{cy-7.5}" width="15" height="15" rx="3.5" fill="{C["accent"]}"/></g>'
    + f'<path class="{stroke_cls}" d="{CHECK_PATH}" transform="translate({x0+7.5},{cy})" fill="none" stroke="#fff" '
      f'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="14"/>'
    + text(tx(2), baseline(cy, 15), "移动端适配", extra=f' class="{txt_dark}"')
    + text(tx(2), baseline(cy, 15), "移动端适配", fill=C["faint"], extra=f' class="{txt_faint}"')
    + f'<rect class="{strike_cls}" x="{tx(2)-1}" y="{cy}" width="{mw+2:.2f}" height="1.2" fill="{C["faint"]}"/>'
)

# ---- the new row (typed): appears at ENTER at cy 308, level 2, outdents at OUTDENT
NEW_CY = 308
new_in = anim([(0, {"opacity": 0}), (ENTER + 0.05, {"opacity": 0}), (ENTER + 0.25, {"opacity": 1}),
               (RESET, {"opacity": 1}), (RESET + 0.03, {"opacity": 0})])
new_x = anim([(0, {"transform": tr(0, 0)}), (OUTDENT, {"transform": tr(0, 0)}), (OUTDENT + 0.25, {"transform": tr(-22.5, 0)}),
              (RESET, {"transform": tr(-22.5, 0)}), (RESET + 0.03, {"transform": tr(0, 0)})])

typed = []
chars1 = "接入统计 "
chars2 = "#开发"
x = tx(2)
caret_frames = []  # (t, x) along the typing
y = baseline(NEW_CY, 15)
char_x = []
for i, ch in enumerate(chars1):
    t = TYPE1 + i * TYPE1_DT
    char_x.append((t, x, ch))
    x += width(ch)
tag_x = x
for i, ch in enumerate(chars2):
    t = TYPE2 + i * TYPE2_DT
    char_x.append((t, x, ch))
    x += width(ch)
end_x = x


def appear(t):
    return anim([(0, {"opacity": 0}), (t, {"opacity": 0}), (t + 0.03, {"opacity": 1}),
                 (RESET, {"opacity": 1}), (RESET + 0.03, {"opacity": 0})], lin=True)


raw_tag = []
for t, cx_, ch in char_x:
    if ch == " ":
        continue
    if ch in chars2 and cx_ >= tag_x:
        raw_tag.append(text(cx_, y, ch, extra=f' class="{appear(t)}"'))
    else:
        typed.append(text(cx_, y, ch, extra=f' class="{appear(t)}"'))
# raw "#开发" fades out, the chip fades in
raw_out = anim([(0, {"opacity": 1}), (CHIP, {"opacity": 1}), (CHIP + 0.25, {"opacity": 0}),
                (RESET, {"opacity": 0}), (RESET + 0.03, {"opacity": 1})])
tw = width(chars2)
chip_bg = anim([(0, {"opacity": 0, "transform": "scale(.85)"}), (CHIP, {"opacity": 0, "transform": "scale(.85)"}),
                (CHIP + 0.22, {"opacity": 1, "transform": "scale(1.06)"}), (CHIP + 0.4, {"opacity": 1, "transform": "scale(1)"}),
                (RESET, {"opacity": 1, "transform": "scale(1)"}), (RESET + 0.03, {"opacity": 0, "transform": "scale(.85)"})],
               box="fill-box", origin="center")
chip_txt = anim([(0, {"opacity": 0}), (CHIP, {"opacity": 0}), (CHIP + 0.25, {"opacity": 1}),
                 (RESET, {"opacity": 1}), (RESET + 0.03, {"opacity": 0})])
typed.append(g("".join(raw_tag), raw_out))
typed.append(f'<rect class="{chip_bg}" x="{tag_x-3:.2f}" y="{NEW_CY-10.5}" width="{tw+6:.2f}" height="21" rx="4" fill="{C["tag_bg"]}"/>')
typed.append(text(tag_x, y, chars2, fill=C["muted"], extra=f' class="{chip_txt}"'))

new_row = checkbox(2, NEW_CY, False) + "".join(typed)
doc.append(g(g(new_row, new_x), new_in))

# ---- rows below the insert point
doc.append(g(row_svg(1, "check", [("date", "2026-12-20"), ("t", " 上线 —— "), ("mark", "周五决定是否如期")], 308), shift_track(28)))

# 会议记录 heading (+ hover chevron and collapsed ring)
MEET = 341
chev_cls = anim([(0, {"opacity": 0}), (PTR_AT_CHEV - 0.15, {"opacity": 0}), (PTR_AT_CHEV + 0.1, {"opacity": 1}),
                 (PTR_AWAY + 0.2, {"opacity": 1}), (PTR_AWAY + 0.6, {"opacity": 0})])
chev_rot = anim([(0, {"transform": "rotate(90deg)"}), (COLLAPSE, {"transform": "rotate(90deg)"}),
                 (COLLAPSE + 0.3, {"transform": "rotate(0deg)"}), (RESET, {"transform": "rotate(0deg)"}),
                 (RESET + 0.03, {"transform": "rotate(90deg)"})], box="fill-box", origin="center")
ring_cls = anim([(0, {"opacity": 0, "transform": "scale(.4)"}), (COLLAPSE + 0.1, {"opacity": 0, "transform": "scale(.4)"}),
                 (COLLAPSE + 0.4, {"opacity": 1, "transform": "scale(1)"}), (RESET, {"opacity": 1, "transform": "scale(1)"}),
                 (RESET + 0.03, {"opacity": 0, "transform": "scale(.4)"})], box="fill-box", origin="center")
meet_head = (
    f'<g class="{ring_cls}"><circle cx="{bx(0)}" cy="{MEET}" r="8" fill="{C["ring"]}"/></g>'
    + row_svg(0, "heading", [("t", "会议记录")], MEET)
    + f'<g class="{chev_cls}"><g transform="translate({bx(0)-16},{MEET})"><path class="{chev_rot}" d="M-1.8 -4 L2.2 0 L-1.8 4" '
      f'fill="none" stroke="{C["muted"]}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g></g>'
)
doc.append(g(meet_head, shift_track(28)))

# 会议记录 children (fade + fold at COLLAPSE)
kids = []
kids.append(f'<rect x="{bx(0)-0.5}" y="353" width="1" height="{523-353}" fill="{C["guide"]}"/>')
kids.append(f'<rect x="{bx(1)-0.5}" y="383" width="1" height="{439-383}" fill="{C["guide"]}"/>')
kids.append(f'<rect x="{bx(1)-0.5}" y="467" width="1" height="{523-467}" fill="{C["guide"]}"/>')
kids.append(row_svg(1, "bullet", [("date", "2026-12-07"), ("t", " 周会")], 371))
kids.append(row_svg(2, "bullet", [("t", "头图换成产品截图")], 399))
kids.append(row_svg(2, "bullet", [("t", "向 "), ("tag", "@小林"), ("t", " 要最终文案")], 427))
kids.append(row_svg(1, "bullet", [("date", "2026-11-30"), ("t", " 启动会")], 455))
kids.append(row_svg(2, "bullet", [("t", "范围：首页、价格页和文档")], 483))
kids.append(row_svg(2, "bullet", [("t", "预算："), ("t", "两个迭代")], 511))
a, b = {"transform": tr(0, 0), "opacity": 1}, {"transform": tr(0, 28), "opacity": 1}
c = {"transform": tr(0, 14), "opacity": 0}
kids_cls = anim([(0, a), (ENTER, a), (ENTER + 0.28, b), (COLLAPSE, b), (COLLAPSE + 0.35, c),
                 (RESET, c), (RESET + 0.03, a)])
doc.append(g("".join(kids), kids_cls))

# 待讨论 block
later = []
later.append(f'<rect x="{bx(0)-0.5}" y="556" width="1" height="{613-556}" fill="{C["guide"]}"/>')
later.append(row_svg(0, "heading", [("t", "待讨论")], 544))
later.append(row_svg(1, "bullet", [("t", "旧链接要不要跳转到新页面？ "), ("tag", "#待讨论")], 573))
later.append(row_svg(1, "bullet", [("t", "价格页要不要放对比表？")], 601))
doc.append(g("".join(later), shift_track(28, -6 * ROW)))

# ---- current-line highlight + caret
hl_a = {"transform": tr(0, 0), "opacity": 1}
hl_b = {"transform": tr(0, 28), "opacity": 1}
hl_c = {"transform": tr(0, 28), "opacity": 0}
hl_cls = anim([(0, hl_a), (ENTER, hl_a), (ENTER + 0.2, hl_b), (HIDE_CARET, hl_b), (HIDE_CARET + 0.3, hl_c),
               (RESET, hl_c), (RESET + 0.03, {"transform": tr(0, 0), "opacity": 0}), (FADE_IN, {"transform": tr(0, 0), "opacity": 1})])
highlight = f'<rect class="{hl_cls}" x="230" y="{280-14}" width="{1120-238}" height="28" rx="6" fill="{C["hover"]}"/>'

caret_fr = []
cx0 = tx(2) + mw
caret_fr += [(0, {"transform": tr(cx0, 280), "opacity": 1}), (ENTER, {"transform": tr(cx0, 280), "opacity": 1}),
             (ENTER + 0.05, {"transform": tr(tx(2), NEW_CY), "opacity": 1})]
xs = tx(2)
for t, cxx, ch in char_x:
    w = width(ch)
    caret_fr += [(t, {"transform": tr(xs, NEW_CY), "opacity": 1}), (t + 0.03, {"transform": tr(cxx + w, NEW_CY), "opacity": 1})]
    xs = cxx + w
caret_fr += [(CHIP, {"transform": tr(end_x, NEW_CY), "opacity": 1}), (CHIP + 0.25, {"transform": tr(end_x + 3, NEW_CY), "opacity": 1}),
             (OUTDENT, {"transform": tr(end_x + 3, NEW_CY), "opacity": 1}),
             (OUTDENT + 0.25, {"transform": tr(end_x + 3 - 22.5, NEW_CY), "opacity": 1}),
             (HIDE_CARET, {"transform": tr(end_x + 3 - 22.5, NEW_CY), "opacity": 1}),
             (HIDE_CARET + 0.2, {"transform": tr(end_x + 3 - 22.5, NEW_CY), "opacity": 0}),
             (RESET, {"transform": tr(cx0, 280), "opacity": 0}), (FADE_IN, {"transform": tr(cx0, 280), "opacity": 1})]
caret_cls = anim(caret_fr, lin=True)
CSS.append("@keyframes blink{0%,55%{opacity:1}56%,100%{opacity:0}}.blink{animation:blink 1.06s step-end infinite}")
caret = f'<g class="{caret_cls}"><rect class="blink" x="0" y="-9.5" width="1.6" height="19" rx=".8" fill="{C["accent"]}"/></g>'


# ---- key caps
def keycap(label, x, y, t0, t1):
    w = width(label, 13, 500) + 22
    cls = anim([(0, {"opacity": 0, "transform": "translateY(4px) scale(.92)"}), (t0, {"opacity": 0, "transform": "translateY(4px) scale(.92)"}),
                (t0 + 0.2, {"opacity": 1, "transform": "translateY(0) scale(1)"}), (t1, {"opacity": 1, "transform": "translateY(0) scale(1)"}),
                (t1 + 0.3, {"opacity": 0, "transform": "translateY(-3px) scale(.96)"})], box="fill-box", origin="center")
    return (f'<g class="{cls}"><rect x="{x}" y="{y-14}" width="{w:.1f}" height="28" rx="7" fill="#fff" stroke="{C["border"]}" '
            f'filter="url(#kshadow)"/>' + text(x + 11, baseline(y, 13), label, 13, 500, C["muted"]) + "</g>")


press = anim([(0, {"transform": "scale(1)"}), (ENTER_KEY + 0.1, {"transform": "scale(1)"}), (ENTER_KEY + 0.2, {"transform": "scale(.94)"}),
              (ENTER_KEY + 0.32, {"transform": "scale(1)"})], box="fill-box", origin="center")
keys = keycap("↩ Return", 560, 280, ENTER_KEY - 0.2, ENTER + 0.55) + keycap("⇧ Shift  ⇥ Tab", 520, NEW_CY, TAB_KEY - 0.2, OUTDENT + 0.7)

# ---- pointer
PTR = ("M0 0 L0 16.6 L4.1 12.8 L6.7 18.9 L9.6 17.7 L7.1 11.8 L12.6 11.8 Z")
p_check = (bx(2) - 1, 281)
p_chev = (bx(0) - 15, MEET + 28 + 1)
p_start = (620, 395)
p_end = (560, 470 - 112)
pf = [(0, {"transform": tr(*p_start), "opacity": 0}), (PTR_IN, {"transform": tr(*p_start), "opacity": 0}),
      (PTR_IN + 0.25, {"transform": tr(p_start[0] - 20, p_start[1] - 15), "opacity": 1}),
      (PTR_AT_CHECK, {"transform": tr(*p_check), "opacity": 1}),
      (PTR_GO2, {"transform": tr(*p_check), "opacity": 1}),
      (PTR_AT_CHEV, {"transform": tr(*p_chev), "opacity": 1}),
      (PTR_AWAY, {"transform": tr(*p_chev), "opacity": 1}),
      (PTR_OUT - 0.3, {"transform": tr(*p_end), "opacity": 1}),
      (PTR_OUT, {"transform": tr(*p_end), "opacity": 0})]
ptr_cls = anim(pf)
click_fr = [(0, {"transform": "scale(1)"})]
for tc in (CLICK1, CLICK2):
    click_fr += [(tc - 0.05, {"transform": "scale(1)"}), (tc + 0.07, {"transform": "scale(.84)"}), (tc + 0.22, {"transform": "scale(1)"})]
click_cls = anim(click_fr)
ripple = []
for tc, (px_, py_) in ((CLICK1, p_check), (CLICK2, p_chev)):
    rc = anim([(0, {"opacity": 0, "transform": "scale(.3)"}), (tc, {"opacity": 0, "transform": "scale(.3)"}),
               (tc + 0.05, {"opacity": .55, "transform": "scale(.5)"}), (tc + 0.5, {"opacity": 0, "transform": "scale(1.4)"})],
              box="fill-box", origin="center")
    ripple.append(f'<circle class="{rc}" cx="{px_}" cy="{py_}" r="13" fill="{C["accent"]}" fill-opacity=".25"/>')
pointer = ("".join(ripple) + f'<g class="{ptr_cls}"><g class="{click_cls}"><path d="{PTR}" fill="#111" stroke="#fff" '
           f'stroke-width="1.3" stroke-linejoin="round" filter="url(#pshadow)"/></g></g>')

# ---------------------------------------------------------------- static chrome
W, H = 1120, 660
STAR = ("M0 -5.6 L1.65 -2.1 L5.4 -1.7 L2.6 0.85 L3.35 4.6 L0 2.75 L-3.35 4.6 L-2.6 0.85 L-5.4 -1.7 L-1.65 -2.1 Z")


def star(x, y, s=1.0):
    return (f'<path d="{STAR}" transform="translate({x},{y}) scale({s})" fill="none" stroke="{C["star"]}" '
            f'stroke-width="1.3" stroke-linejoin="round"/>')


def chev(x, y, down):
    d = "M-3.5 -1.6 L0 1.9 L3.5 -1.6" if down else "M-1.6 -3.5 L1.9 0 L-1.6 3.5"
    return f'<path d="{d}" transform="translate({x},{y})" fill="none" stroke="{C["muted"]}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>'


def dot(x, y):
    return f'<circle cx="{x}" cy="{y}" r="2.3" fill="{C["bullet"]}"/>'


side = [f'<rect x="0" y="29" width="222" height="{H-29}" fill="{C["side"]}"/>',
        f'<rect x="222" y="29" width="1" height="{H-29}" fill="{C["divider"]}"/>']


def sl(y, s, x=34, size=13, weight=400, fill=C["text"]):
    return text(x, baseline(y, size), s, size, weight, fill)


side.append(sl(51, "收藏", 13, 12, 600, C["muted"]))
side.append(f'<rect x="7" y="121" width="207" height="26" rx="6" fill="{C["sel"]}"/>')
for y, s in ((78, "研究笔记：学习与记忆"), (106, "阅读清单"), (134, "网站改版"), (162, "本周聚焦")):
    side += [star(20, y), sl(y, s)]
side.append(sl(191, "大纲", 13, 12, 600, C["muted"]))
side.append(f'<path d="M-5.5 0.5 L0 -4.8 L5.5 0.5 M-4 -0.8 V5 H4 V-0.8" transform="translate(20,218)" fill="none" stroke="{C["muted"]}" stroke-width="1.3" stroke-linejoin="round"/>')
side.append(sl(218, "主页"))
side += [chev(20, 246, True), sl(246, "研究笔记：学习与记忆"), star(201, 246)]
for y, s in ((274, "间隔重复胜过临时抱佛脚 —…"), (302, "关键公式"), (330, "本周"), (358, "待解决的问题")):
    side += [dot(35, y), sl(y, s, 49)]
side.append(f'<rect x="7" y="373" width="207" height="26" rx="6" fill="{C["sel"]}"/>')
side += [chev(20, 386, True), sl(386, "网站改版"), star(201, 386)]
for y, s, kind in ((414, "里程碑", ">"), (442, "会议记录", ">"), (470, "待讨论", ">"), (498, "以后再做", ".")):
    side += [chev(35, y, False) if kind == ">" else dot(35, y), sl(y, s, 49)]
side += [star(20, 526), sl(526, "阅读清单"), chev(20, 554, False), sl(554, "想法"), dot(20, 582), sl(582, "旅行：春天去京都"),
         chev(20, 610, False), sl(610, "本周聚焦"), star(201, 610), chev(20, 638, False), sl(638, "日记")]

titlebar = (f'<rect x="0" y="0" width="{W}" height="29" fill="#fff"/>'
            f'<rect x="0" y="28.5" width="{W}" height=".6" fill="{C["divider"]}"/>'
            f'<circle cx="15" cy="14.5" r="6" fill="#ff5f57"/><circle cx="33" cy="14.5" r="6" fill="#febc2e"/>'
            f'<circle cx="51" cy="14.5" r="6" fill="#28c840"/>' + text(69, baseline(14.5, 13), "网站改版 — Flowie", 13, 600))

toolbar = (f'<rect x="242" y="38" width="26" height="26" rx="6" fill="{C["sel"]}"/>'
           f'<rect x="248.5" y="45" width="13" height="12" rx="2.2" fill="none" stroke="{C["accent"]}" stroke-width="1.3"/>'
           f'<line x1="253" y1="45" x2="253" y2="57" stroke="{C["accent"]}" stroke-width="1.3"/>'
           f'<path d="M-5 0.5 L0 -4.4 L5 0.5 M-3.6 -0.8 V4.6 H3.6 V-0.8" transform="translate(281,51)" fill="none" stroke="{C["muted"]}" stroke-width="1.2" stroke-linejoin="round"/>'
           + star(W - 90, 51, 1.15)
           + f'<rect x="{W-66.5}" y="45" width="13" height="12" rx="2" fill="none" stroke="{C["muted"]}" stroke-width="1.2"/>'
             f'<line x1="{W-66.5}" y1="48.5" x2="{W-53.5}" y2="48.5" stroke="{C["muted"]}" stroke-width="1.2"/>'
             f'<circle cx="{W-31}" cy="50" r="4.6" fill="none" stroke="{C["muted"]}" stroke-width="1.3"/>'
             f'<line x1="{W-27.6}" y1="53.4" x2="{W-24.5}" y2="56.5" stroke="{C["muted"]}" stroke-width="1.4" stroke-linecap="round"/>')

# reset cross-fade of the page content
page_fade = anim([(0, {"opacity": 1}), (FADE_OUT, {"opacity": 1}), (RESET - 0.1, {"opacity": 0}),
                  (FADE_IN, {"opacity": 0}), (FADE_IN + 0.7, {"opacity": 1})])

window = (
    f'<g transform="translate(80,44)">'
    f'<rect x="0" y="0" width="{W}" height="{H}" rx="11" fill="{C["bg"]}" filter="url(#wshadow)"/>'
    f'<g clip-path="url(#wclip)">'
    + "".join(side) + titlebar + toolbar
    + g(highlight + "".join(doc) + caret + keys + pointer, page_fade)
    + "</g>"
    f'<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="10.5" fill="none" stroke="#1f232822"/>'
    "</g>"
)

# ---------------------------------------------------------------- captions
caps = []
cw = 1120 / 4
for i, ((t0, t1), s) in enumerate(zip(CAPS, CAP_TEXT)):
    on, off = {"opacity": 1}, {"opacity": .32}
    fr = [(0, on if t0 == 0 else off)]
    if t0 > 0:
        fr += [(t0 - 0.05, off), (t0 + 0.25, on)]
    fr += [(t1 - 0.05, on), (t1 + 0.25, off)]
    if i == 0:
        fr += [(FADE_IN, off), (FADE_IN + 0.4, on)]
    cls = anim(fr)
    x = 80 + cw * i + 28
    caps.append(g(f'<rect x="{x}" y="752" width="20" height="20" rx="5" fill="{C["accent"]}" fill-opacity=".12"/>'
                  + text(x + 10, 766.5, str(i + 1), 12, 600, C["accent"], ' text-anchor="middle"')
                  + text(x + 30, 767, s, 14, 500, C["text"]), cls))
    # progress bar under each caption
    bar = anim([(0, {"transform": "scaleX(0)"}), (t0, {"transform": "scaleX(0)"}), (t1, {"transform": "scaleX(1)"}),
                (t1 + 0.2, {"transform": "scaleX(1)", "opacity": 1}), (t1 + 0.6, {"transform": "scaleX(1)", "opacity": 0}),
                (T, {"transform": "scaleX(0)", "opacity": 0})], lin=True, box="fill-box", origin="left center")
    caps.append(f'<rect x="{x}" y="782" width="{cw-56}" height="2" rx="1" fill="{C["border"]}"/>')
    caps.append(f'<rect class="{bar}" x="{x}" y="782" width="{cw-56}" height="2" rx="1" fill="{C["accent"]}"/>')

# ---------------------------------------------------------------- assemble
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 810" width="1280" height="810" role="img" aria-label="Flowie 演示：回车新建条目、标签即时成形、Shift-Tab 调整层级、勾选完成、折叠分支">
<!-- Generated by gen.py: pure SVG + CSS keyframes, one {T:g}s timeline -->
<defs>
<linearGradient id="bgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5f2ea"/><stop offset=".55" stop-color="#eef4ef"/><stop offset="1" stop-color="#f3efe4"/></linearGradient>
<clipPath id="wclip"><rect x="0" y="0" width="{W}" height="{H}" rx="11"/></clipPath>
<filter id="wshadow" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#1f3a2c" flood-opacity=".16"/><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".06"/></filter>
<filter id="kshadow" x="-20%" y="-30%" width="140%" height="170%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000" flood-opacity=".1"/></filter>
<filter id="pshadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1" stdDeviation="1" flood-color="#000" flood-opacity=".3"/></filter>
</defs>
<style>
text{{font-family:{FONT};white-space:pre}}
.f{{animation-duration:{T:g}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:{EASE}}}
{chr(10).join(CSS)}
@media (prefers-reduced-motion:reduce){{.f,.blink{{animation:none}}}}
</style>
<rect width="1280" height="810" fill="url(#bgg)"/>
{window}
{"".join(caps)}
</svg>
'''
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, "w").write(svg)
json.dump(sorted(WANTED), open(os.path.join(HERE, "wanted.json"), "w"), ensure_ascii=False)
print(OUT, f"{len(svg)/1024:.1f} KB", f"{_n[0]} animations")
