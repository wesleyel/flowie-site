"""Director: high-level shot primitives, @shot decorator, and frame capture engine."""

from __future__ import annotations

import re
import time
from contextlib import contextmanager
from dataclasses import dataclass
from functools import wraps
from pathlib import Path
from typing import Any, Callable, Concatenate, Iterator, ParamSpec, TypeVar

from .ipc import RpcClient
from .shortcuts import ShortcutBinding, ShortcutRegistry

FPS = 30
FRAME_DT = 1.0 / FPS
FRAME_MS = 1000.0 / FPS
DEFAULT_SHORTCUT_HOLD_MS = 300
ID_RE = re.compile(r"\[id:([0-9a-fA-F-]{6,36}|home)(?:,|\])")

P = ParamSpec("P")
R = TypeVar("R")


@dataclass
class FrameRecord:
    index: int
    act: str
    slug: str
    caption: str
    ticks: int
    duration_ms: int
    path: str
    width: int
    height: int
    draw_ms: float
    render_ms: float
    quad_count: int
    shortcut: dict[str, Any] | None = None


def ms_to_ticks(ms: float, minimum: int = 1) -> int:
    return max(minimum, int(round(ms / FRAME_MS)))


def ease_in_out_cubic(x: float) -> float:
    t = max(0.0, min(1.0, x))
    return 4.0 * t * t * t if t < 0.5 else 1.0 - ((-2.0 * t + 2.0) ** 3) / 2.0


def human_char_ms(ch: str, base_ms: int = 68) -> int:
    if ch == " ":
        return base_ms + 28
    if ch in "\\{}[]$#@&*=+-^_.,:;!?`\"/":
        return base_ms + 34
    return base_ms


def format_shortcut_toast(shortcut: dict[str, Any] | None) -> str | None:
    if not shortcut:
        return None
    primary = (shortcut.get("primary") or "").strip()
    if not primary:
        return None
    label = (shortcut.get("label") or "").strip()
    return f"{primary} · {label}" if label else primary


def shot(
    default_anim: int = 267,
    default_hold: int = 600,
    *,
    slug: str | None = None,
    op: str | None = None,
    shortcut_id: str | None = None,
    shortcut_resolver: Callable[..., ShortcutBinding | None] | None = None,
) -> Callable[[Callable[Concatenate["Director", P], R]], Callable[..., R]]:
    """Turn any Director RPC method into an auto-numbered, auto-recorded shot action.

    Decorated methods automatically accept keyword arguments:
      - caption: Human-readable subtitle for manifest & preview.html
      - anim: Animation capture duration in ms (default: `default_anim`)
      - hold: Trailing hold duration in ms on the final frame (default: `default_hold`)
      - tag: Optional short suffix for the frame filename (defaults to method name)
      - shortcut: Optional shortcut ID, `ShortcutBinding`, or `""` to suppress keycap badge
      - toast: Optional custom toast text, `True` to force shortcut toast, or `False`/`""` to suppress
    """

    def decorator(fn: Callable[Concatenate["Director", P], R]) -> Callable[..., R]:
        @wraps(fn)
        def wrapper(
            self: "Director",
            *args: P.args,
            caption: str = "",
            anim: int = default_anim,
            hold: int = default_hold,
            tag: str | None = None,
            shortcut: str | ShortcutBinding | None = None,
            toast: str | bool | None = None,
            **kwargs: P.kwargs,
        ) -> R:
            fallback: ShortcutBinding | None = None
            if shortcut_resolver is not None:
                fallback = shortcut_resolver(self, *args, **kwargs)
            elif op is not None:
                fallback = self.shortcut_for_op(op)
            elif shortcut_id is not None:
                fallback = self.shortcut(shortcut_id)
            shortcut_payload = self._resolve_shortcut(shortcut, fallback=fallback)
            result = fn(self, *args, **kwargs)
            toast_text = self._resolve_toast_text(toast, shortcut_payload)
            extra_hold = self._toast_hold_ms(toast_text)
            with self.toast_overlay(toast_text):
                self.record_anim(
                    self._next_slug(tag or slug or fn.__name__),
                    caption or fn.__name__,
                    anim_ms=anim,
                    hold_ms=hold + extra_hold,
                    shortcut=shortcut_payload,
                )
            return result

        return wrapper

    return decorator


class Director:
    """Stateful storyboard executor: manages act context, auto-numbering, and 30fps capture."""

    def __init__(
        self,
        rpc: RpcClient,
        frames_dir: Path,
        *,
        fps: int = FPS,
        show_shortcut_toast: bool = True,
        shortcut_hold_ms: int = DEFAULT_SHORTCUT_HOLD_MS,
    ) -> None:
        self.rpc = rpc
        self.frames_dir = frames_dir
        self.frames_dir.mkdir(parents=True, exist_ok=True)
        self.fps = fps
        self.show_shortcut_toast = show_shortcut_toast
        self.shortcut_hold_ms = max(0, int(shortcut_hold_ms))
        self.frames: list[FrameRecord] = []
        self.capture_wall_s = 0.0
        self.shortcuts = ShortcutRegistry()

        self._act_num = 0
        self._act_key = "act0"
        self._act_title = "Act 0"
        self._step_num = 0

    # --- Act & UI scope context managers ---

    @contextmanager
    def act(self, key: str, title: str) -> Iterator[None]:
        self._act_num += 1
        self._act_key = key
        self._act_title = f"Act {self._act_num} · {title}"
        self._step_num = 0
        try:
            yield
        finally:
            pass

    @contextmanager
    def hover_link(
        self,
        target_id: str,
        row_id: str,
        *,
        dx: float = 360.0,
        caption: str = "Hover link preview",
        anim: int = 233,
        hold: int = 1100,
    ) -> Iterator[None]:
        rb = self.row_bounds(row_id)
        self.rpc.call(
            "shot.hover_link",
            {"target": target_id, "x": float(rb["x"]) + dx, "y": float(rb["y"]) + float(rb["h"]) * 0.5},
        )
        self.record_anim(self._next_slug("hover"), caption, anim_ms=anim, hold_ms=hold)
        try:
            yield
        finally:
            self.rpc.call("shot.hover_link", {"close": True})
            self.record_anim(self._next_slug("hover_close"), "Closing link preview", anim_ms=133, hold_ms=0)

    @contextmanager
    def math_error_card(
        self,
        node_id: str,
        *,
        caption: str = "ParseError diagnostic card",
        anim: int = 233,
        hold: int = 1250,
    ) -> Iterator[None]:
        mb = self.row_bounds(node_id)
        self.rpc.call(
            "shot.math_error",
            {
                "id": node_id,
                "x": float(mb["x"]) + min(float(mb["w"]) - 80.0, 560.0),
                "y": float(mb["y"]) + float(mb["h"]) * 0.65,
            },
        )
        self.record_anim(self._next_slug("math_diag"), caption, anim_ms=anim, hold_ms=hold)
        try:
            yield
        finally:
            self.rpc.call("shot.hover_link", {"close": True})
            self.record_anim(self._next_slug("math_diag_close"), "Closing ParseError diagnostic popover", anim_ms=133, hold_ms=0)

    def _next_slug(self, name: str) -> str:
        self._step_num += 1
        clean = re.sub(r"[^a-zA-Z0-9_]+", "_", name).strip("_").lower() or "step"
        return f"act{self._act_num}_{self._step_num:02d}_{clean}"

    # --- Low-level RPC & synchronization ---

    def wait_idle(self, min_wait: float = 0.03, timeout: float = 10.0) -> None:
        if min_wait > 0:
            time.sleep(min_wait)
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if self.rpc.call("shot.idle") == "idle":
                return
            time.sleep(0.02)

    def cmd(self, cmd_id: str, args: dict[str, Any] | None = None, *, wait: float = 0.04) -> str:
        params: dict[str, Any] = {"id": cmd_id}
        if args is not None:
            params["args"] = args
        res = self.rpc.call("shot.cmd", params)
        self.wait_idle(min_wait=wait)
        return res

    def caret(self, node_id: str, offset: int | None = None, end: int | None = None) -> None:
        params: dict[str, Any] = {"id": node_id, "note": False}
        if offset is not None:
            params["offset"] = offset
        if end is not None:
            params["end"] = end
        self.rpc.call("shot.caret", params)
        self.wait_idle(min_wait=0.02)

    def clear_focus_if_any(self) -> None:
        for _ in range(2):
            cur = self.rpc.call("current")
            if "Focused bullet" in cur or "Selected bullets" in cur:
                self.cmd("search.escape")

    def _extract_id(self, prefix: str) -> str:
        for line in self.rpc.call("current").splitlines():
            if line.startswith(prefix):
                m = ID_RE.search(line)
                if m:
                    return m.group(1)
        raise RuntimeError(f"No {prefix} found in current()")

    def focused_id(self) -> str:
        return self._extract_id("Focused bullet")

    def try_focused_id(self) -> str | None:
        for line in self.rpc.call("current").splitlines():
            if line.startswith("Focused bullet"):
                m = ID_RE.search(line)
                if m:
                    return m.group(1)
        return None

    def page_id(self) -> str:
        return str(self.state_info()["zoom"])

    # --- Shortcut registry & operation binding ---

    def load_shortcuts(self, op_map: dict[str, str] | None = None) -> ShortcutRegistry:
        rows = self.rpc.call_json("shot.shortcuts")
        self.shortcuts = ShortcutRegistry.from_rpc_rows(rows, op_map=op_map)
        return self.shortcuts

    def bind_shortcut(self, op_name: str, shortcut_id: str) -> ShortcutBinding | None:
        return self.shortcuts.bind_op(op_name, shortcut_id)

    def shortcut(self, shortcut_id: str) -> ShortcutBinding | None:
        return self.shortcuts.get(shortcut_id)

    def shortcut_for_op(self, op_name: str) -> ShortcutBinding | None:
        return self.shortcuts.for_op(op_name)

    def shortcut_for_cmd(self, cmd_id: str, args: dict[str, Any] | None = None) -> ShortcutBinding | None:
        return self.shortcuts.for_command(cmd_id, args)

    def _resolve_shortcut(
        self,
        spec: str | ShortcutBinding | None,
        *,
        fallback: ShortcutBinding | None = None,
    ) -> dict[str, Any] | None:
        if spec == "":
            return None
        if isinstance(spec, ShortcutBinding):
            return spec.to_overlay_dict()
        if isinstance(spec, str):
            found = self.shortcuts.get(spec)
            return found.to_overlay_dict() if found is not None else None
        if fallback is not None:
            return fallback.to_overlay_dict()
        return None

    # --- Toast overlay helpers (`shot.toast`) ---

    def toast(self, text: str | None = None) -> None:
        self.rpc.call("shot.toast", {"text": text} if text else {})

    def clear_toast(self) -> None:
        self.toast(None)

    @contextmanager
    def toast_overlay(self, text: str | None) -> Iterator[None]:
        if not text:
            yield
            return
        self.toast(text)
        try:
            yield
        finally:
            self.clear_toast()

    def _resolve_toast_text(self, toast: str | bool | None, shortcut: dict[str, Any] | None) -> str | None:
        if toast is False or toast == "":
            return None
        if isinstance(toast, str):
            return toast.strip() or None
        if toast is True or (toast is None and self.show_shortcut_toast):
            return format_shortcut_toast(shortcut)
        return None

    def _toast_hold_ms(self, toast_text: str | None) -> int:
        if toast_text and self.shortcut_hold_ms > 0:
            return self.shortcut_hold_ms
        return 0

    def wipe(self) -> None:
        self.rpc.call("shot.wipe", {})
        self.wait_idle(min_wait=0.05)

    def ensure_empty_bullet(self, parent_id: str = "home") -> str:
        nid = self.create_node(parent_id, "- .")
        self.caret(nid, 0, 1)
        self.cmd("edit.backspace")
        return nid

    def row_bounds(self, node_id: str) -> dict[str, Any]:
        return self.rpc.call_json("shot.row_bounds", {"id": node_id})

    def create_node(self, parent_id: str, markdown: str) -> str:
        res = self.rpc.call("create", {"parent": parent_id, "markdown": markdown})
        m = ID_RE.search(res)
        if not m:
            raise RuntimeError(f"Could not parse created node ID from: {res!r}")
        return m.group(1)

    def read_node(self, node_id: str, *, depth: int = 1) -> str:
        return self.rpc.call("read", {"id": node_id, "depth": depth})

    def update_node(self, node_id: str, text: str) -> None:
        self.rpc.call("update", {"id": node_id, "text": text})
        self.wait_idle(min_wait=0.05)

    def query_info(self, query_id: str) -> dict[str, Any]:
        return self.rpc.call_json("shot.inline_query", {"id": query_id})

    def state_info(self) -> dict[str, Any]:
        return self.rpc.call_json("shot.state")

    # --- Frame capture & pacing ---

    def _pace(self, t_next: float) -> float:
        t_next += FRAME_DT
        now = time.monotonic()
        if t_next > now:
            time.sleep(t_next - now)
            return t_next
        return now

    def capture(
        self,
        slug: str,
        caption: str,
        *,
        duration_ms: float | None = None,
        ticks: int | None = None,
        quiet: bool = False,
        shortcut: dict[str, Any] | None = None,
    ) -> FrameRecord:
        idx = len(self.frames) + 1
        fname = f"{idx:04d}_{slug}.png"
        ticks = max(1, int(ticks)) if ticks is not None else ms_to_ticks(duration_ms or FRAME_MS)
        t0 = time.monotonic()
        rep = self.rpc.call_json("shot.capture", {"out_path": str(self.frames_dir / fname), "live": True})
        self.capture_wall_s += time.monotonic() - t0
        rec = FrameRecord(
            index=idx,
            act=self._act_title,
            slug=slug,
            caption=caption,
            ticks=ticks,
            duration_ms=int(round(ticks * FRAME_MS)),
            path=f"frames/{fname}",
            width=int(rep["width"]),
            height=int(rep["height"]),
            draw_ms=float(rep["draw_ms"]),
            render_ms=float(rep["render_ms"]),
            quad_count=int(rep["quad_count"]),
            shortcut=shortcut,
        )
        self.frames.append(rec)
        if not quiet or idx % 10 == 0 or ticks > 2:
            print(
                f"[{idx:04d}|t={ticks:2d}] {rec.act[:28]:28s} | {slug:34s} | "
                f"draw={rec.draw_ms:.2f}ms render={rec.render_ms:.2f}ms quads={rec.quad_count}"
            )
        return rec

    def snap(
        self,
        caption: str,
        *,
        hold: int = 800,
        tag: str = "snap",
        shortcut: str | ShortcutBinding | None = None,
        toast: str | bool | None = None,
    ) -> FrameRecord:
        """Capture a single still frame held for `hold` ms."""
        shortcut_payload = self._resolve_shortcut(shortcut)
        toast_text = self._resolve_toast_text(toast, shortcut_payload)
        extra_hold = self._toast_hold_ms(toast_text)
        with self.toast_overlay(toast_text):
            return self.capture(
                self._next_slug(tag),
                caption,
                duration_ms=hold + extra_hold,
                shortcut=shortcut_payload,
            )

    def record_anim(
        self,
        slug: str,
        caption: str,
        anim_ms: int,
        hold_ms: int = 0,
        *,
        shortcut: dict[str, Any] | None = None,
    ) -> None:
        n_steps = max(1, ms_to_ticks(anim_ms))
        hold_ticks = max(0, int(round(hold_ms / FRAME_MS))) if hold_ms > 0 else 0
        t_next = time.monotonic()
        for i in range(1, n_steps + 1):
            is_last = i == n_steps
            self.capture(
                f"{slug}_{i:02d}",
                caption,
                ticks=1 + hold_ticks if is_last else 1,
                quiet=not is_last,
                shortcut=shortcut,
            )
            if not is_last:
                t_next = self._pace(t_next)

    # --- Declarative @shot primitives (easy to extend!) ---

    @shot(
        default_anim=300,
        default_hold=650,
        slug="cmd",
        shortcut_resolver=lambda self, cmd_id, args=None: self.shortcut_for_cmd(cmd_id, args),
    )
    def cmd_anim(self, cmd_id: str, args: dict[str, Any] | None = None) -> str:
        params: dict[str, Any] = {"id": cmd_id}
        if args is not None:
            params["args"] = args
        return self.rpc.call("shot.cmd", params)

    @shot(default_anim=333, default_hold=200, op="zoom")
    def zoom(self, node_id: str) -> None:
        self.rpc.call("shot.zoom", {"id": node_id})

    @shot(
        default_anim=300,
        default_hold=800,
        shortcut_resolver=lambda self, _node_id, collapsed: self.shortcut_for_op(
            "fold_collapse" if collapsed else "fold_expand"
        ),
    )
    def fold(self, node_id: str, collapsed: bool) -> None:
        self.rpc.call("shot.fold", {"id": node_id, "collapsed": collapsed})

    @shot(default_anim=233, default_hold=800, op="star")
    def star(self, node_id: str) -> None:
        self.rpc.call("shot.star", {"id": node_id})

    @shot(default_anim=300, default_hold=650, op="sidebar")
    def sidebar(self, *, open: bool = True, width: int = 272, expand: list[str] | None = None) -> None:
        params: dict[str, Any] = {"open": open, "width": width}
        if expand is not None:
            params["expand"] = expand
        self.rpc.call("shot.sidebar", params)

    @shot(default_anim=233, default_hold=250, op="palette_open")
    def palette_open(self, query: str = "") -> None:
        self.rpc.call("shot.palette", {"query": query})

    @shot(default_anim=300, default_hold=750)
    def palette_confirm(self) -> None:
        self.rpc.call("shot.palette_update", {"confirm": True})

    @shot(default_anim=300, default_hold=1050, op="calendar_open")
    def calendar_open(self) -> None:
        self.rpc.call("shot.calendar", {})

    @shot(default_anim=400, default_hold=650)
    def calendar_open_day(self, iso_date: str) -> None:
        self.rpc.call("shot.calendar_open_day", {"date": iso_date})

    @shot(default_anim=200, default_hold=450)
    def inline_confirm(self) -> None:
        self.rpc.call("shot.inline_confirm")

    @shot(default_anim=200, default_hold=850)
    def scroll_to(self, node_id: str) -> None:
        self.rpc.call("shot.scroll", {"id": node_id})

    @shot(default_anim=267, default_hold=850)
    def query_page(self, query_id: str, page: int) -> dict[str, Any]:
        info = self.rpc.call_json("shot.inline_query", {"id": query_id, "page": page})
        self.cmd("nav.scroll_bottom")
        return info

    @shot(default_anim=333, default_hold=950, op="complete")
    def complete(self, node_id: str, completed: bool = True) -> None:
        self.rpc.call("complete", {"id": node_id, "completed": completed})

    @shot(default_anim=300, default_hold=850)
    def search_expand(self, node_id: str) -> None:
        self.rpc.call("shot.search_expand", {"id": node_id})

    @shot(default_anim=300, default_hold=750, op="settings")
    def settings(self, tab: str = "appearance") -> None:
        self.rpc.call("shot.settings", {"tab": tab})

    @shot(default_anim=233, default_hold=850)
    def theme(self, *, mode: str, light_theme: str | None = None, dark_theme: str | None = None) -> None:
        params = {k: v for k, v in [("mode", mode), ("light_theme", light_theme), ("dark_theme", dark_theme)] if v is not None}
        self.rpc.call("shot.theme", params)

    @shot(default_anim=267, default_hold=750)
    def insert_image(self, path: str | Path) -> None:
        self.rpc.call("shot.insert_image", {"path": str(path)})

    @shot(default_anim=233, default_hold=450)
    def capsule_open(self) -> None:
        self.rpc.call("shot.capsule", {"open": True})

    @shot(default_anim=300, default_hold=850)
    def capsule_confirm(self, *, open_after: bool = False) -> None:
        self.rpc.call("shot.capsule", {"confirm": True, "open_after": open_after})

    # --- Multi-frame motion primitives ---

    def type_text(
        self,
        text: str,
        *,
        caption: str,
        tag: str = "type",
        every: int = 1,
        char_ms: int = 64,
        final_ms: int | None = None,
        anim_first_ms: int = 0,
        anim_last_ms: int = 0,
        wait: float = 0.03,
    ) -> None:
        slug = self._next_slug(tag)
        total, step = len(text), max(1, every)
        for idx, ch in enumerate(text, start=1):
            self.rpc.call("shot.type", {"text": ch})
            time.sleep(0.01)
            if idx % step == 0 or idx == total:
                is_first, is_last = idx == 1, idx == total
                if is_first and anim_first_ms > 0:
                    self.record_anim(f"{slug}_{idx:02d}", caption, anim_first_ms, (final_ms or 0) if is_last else 0)
                elif is_last and anim_last_ms > 0:
                    if wait > 0.05:
                        time.sleep(min(wait, 0.15))
                    self.record_anim(f"{slug}_{idx:02d}", caption, anim_last_ms, final_ms or 0)
                else:
                    if is_last and wait > 0.05:
                        self.wait_idle(min_wait=wait)
                    dur = final_ms if (is_last and final_ms is not None) else human_char_ms(ch, char_ms)
                    self.capture(f"{slug}_{idx:02d}", caption, ticks=ms_to_ticks(dur, minimum=2), quiet=not is_last)

    def slash_pick(
        self,
        token: str,
        label: str,
        *,
        char_ms: int = 115,
        hold_ms: int = 680,
        confirm_ms: int = 233,
        after_ms: int = 150,
        toast: str | bool | None = None,
    ) -> None:
        self.type_text(
            token,
            caption=f"Typing `{token}` to pick {label} from `/` menu",
            tag=f"slash_{token.lstrip('/')}",
            char_ms=char_ms,
            final_ms=hold_ms,
            anim_first_ms=133,
        )
        self.inline_confirm(caption=f"Confirmed {label} from `/` menu", anim=confirm_ms, hold=after_ms, tag="slash_ok", toast=toast)

    def type_capsule(
        self,
        text: str,
        *,
        caption: str,
        tag: str = "capsule_type",
        field: int = 0,
        char_anim_ms: int = 100,
        final_anim_ms: int = 267,
        final_hold_ms: int = 650,
    ) -> None:
        slug = self._next_slug(tag)
        for idx in range(1, len(text) + 1):
            is_last = idx == len(text)
            self.rpc.call("shot.capsule", {"text": text[:idx], "field": field})
            self.record_anim(
                f"{slug}_{idx:02d}",
                f"{caption}: '{text[:idx]}'",
                final_anim_ms if is_last else char_anim_ms,
                final_hold_ms if is_last else 0,
            )

    def walk_caret(
        self,
        node_id: str,
        offsets: list[int],
        *,
        caption: str,
        tag: str = "caret_walk",
        step_ms: int = 67,
        final_ms: int = 850,
    ) -> None:
        slug = self._next_slug(tag)
        total = len(offsets)
        for idx, off in enumerate(offsets, start=1):
            is_last = idx == total
            self.caret(node_id, off)
            self.capture(
                f"{slug}_{idx:02d}",
                caption,
                ticks=ms_to_ticks(final_ms if is_last else step_ms, minimum=2),
                quiet=not is_last,
            )

    def type_palette(
        self,
        query: str,
        *,
        caption: str,
        tag: str = "palette_type",
        char_anim_ms: int = 133,
        final_anim_ms: int = 367,
        final_hold_ms: int = 750,
    ) -> None:
        slug = self._next_slug(tag)
        for idx in range(1, len(query) + 1):
            is_last = idx == len(query)
            self.rpc.call("shot.palette_update", {"query": query[:idx]})
            self.record_anim(
                f"{slug}_{idx:02d}",
                f"{caption}: '{query[:idx]}'",
                final_anim_ms if is_last else char_anim_ms,
                final_hold_ms if is_last else 0,
            )

    def type_search(
        self,
        query: str,
        *,
        caption: str,
        tag: str = "search",
        char_hold_ms: int = 320,
        final_hold_ms: int = 1100,
        shortcut: str | ShortcutBinding | None = None,
        toast: str | bool | None = None,
    ) -> None:
        slug = self._next_slug(tag)
        shortcut_payload = self._resolve_shortcut(shortcut, fallback=self.shortcut_for_op("type_search"))
        toast_text = self._resolve_toast_text(toast, shortcut_payload)
        extra_hold = self._toast_hold_ms(toast_text)
        for idx in range(1, len(query) + 1):
            is_last = idx == len(query)
            self.rpc.call("shot.search", {"query": query[:idx]})
            if idx == 1:
                with self.toast_overlay(toast_text):
                    self.record_anim(f"{slug}_{idx:02d}_open", f"{caption}: '{query[:idx]}'", 200, extra_hold, shortcut=shortcut_payload)
            self.wait_idle(min_wait=0.08 if idx == 1 else 0.05)
            time.sleep(0.04)
            self.wait_idle(min_wait=0.02)
            self.capture(
                f"{slug}_{idx:02d}",
                f"{caption}: '{query[:idx]}'",
                ticks=ms_to_ticks(final_hold_ms if is_last else char_hold_ms),
                shortcut=shortcut_payload,
            )

    def scroll_px(
        self,
        start_px: float,
        end_px: float,
        *,
        caption: str,
        tag: str = "glide",
        steps: int = 16,
        hold_ms: int = 167,
    ) -> None:
        slug = self._next_slug(tag)
        t_next = time.monotonic()
        for i in range(1, steps + 1):
            px_val = start_px + (end_px - start_px) * ease_in_out_cubic(i / steps)
            self.rpc.call("shot.scroll", {"px": px_val, "drag": True})
            self.capture(
                f"{slug}_{i:02d}",
                f"{caption} ({round(px_val)} px)",
                ticks=ms_to_ticks(hold_ms) if i == steps else 1,
                quiet=i < steps,
            )
            if i < steps:
                t_next = self._pace(t_next)

    def scroll_sweep(
        self,
        start_ratio: float,
        end_ratio: float,
        *,
        steps: int,
        caption: str,
        tag: str = "sweep",
        hold_ms: int = 850,
        sidebar: bool = False,
    ) -> None:
        slug = self._next_slug(tag)
        t_next = time.monotonic()
        for i in range(1, steps + 1):
            r = start_ratio + (end_ratio - start_ratio) * ease_in_out_cubic(i / steps)
            self.rpc.call(
                "shot.sidebar_scroll" if sidebar else "shot.scroll",
                {"ratio": r} if sidebar else {"ratio": r, "drag": True},
            )
            is_last = i == steps
            self.capture(
                f"{slug}_{i:02d}",
                f"{caption} ({round(r * 100)}%)",
                ticks=ms_to_ticks(hold_ms) if (is_last and sidebar) else 1,
                quiet=not is_last,
            )
            if not is_last:
                t_next = self._pace(t_next)
        if not sidebar:
            self.rpc.call("shot.scroll", {"ratio": end_ratio, "drag": False})
            self.record_anim(f"{slug}_settle", f"{caption} ({round(end_ratio * 100)}%)", 233, hold_ms)
