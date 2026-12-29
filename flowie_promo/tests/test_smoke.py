"""Cross-platform smoke and unit tests for Flowie promo recorder."""

from __future__ import annotations

import json
import socket
import sqlite3
import sys
import tempfile
import threading
import unittest
from contextlib import closing
from pathlib import Path
from unittest import mock
from uuid import uuid4

import run_promo
from promo.db import prepare_clean_db, prepare_en_db
from promo.director import DEFAULT_SHORTCUT_HOLD_MS, FRAME_MS, Director, ms_to_ticks
from promo.ipc import RpcClient, normalize_pipe_path
from promo.runner import assemble_outputs, find_exe
from promo.scripts.launch_1_2 import show as launch_show
from promo.scripts.site_video import SVG_ASSET, show as site_show
from promo.storyboard import ShowContext, Storyboard

SAMPLE_SHORTCUTS = [
    {
        "id": "jump",
        "group": "navigation",
        "label": "Quick Jump",
        "target": {"kind": "command", "id": "nav.jump"},
        "keys": ["ctrl-k"],
        "display": ["Ctrl+K"],
    },
    {
        "id": "zoom-in",
        "group": "navigation",
        "label": "Zoom In",
        "target": {"kind": "command", "id": "nav.zoom_in"},
        "keys": ["ctrl-]"],
        "display": ["Ctrl+]"],
    },
    {
        "id": "collapse",
        "group": "outline",
        "label": "Collapse",
        "target": {"kind": "command", "id": "outline.collapse"},
        "keys": ["ctrl-up"],
        "display": ["Ctrl+Up"],
    },
    {
        "id": "expand",
        "group": "outline",
        "label": "Expand",
        "target": {"kind": "command", "id": "outline.expand"},
        "keys": ["ctrl-down"],
        "display": ["Ctrl+Down"],
    },
    {
        "id": "level-1",
        "group": "outline",
        "label": "Expand Level 1",
        "target": {"kind": "command", "id": "outline.expand_level", "args": {"level": 1}},
        "keys": ["alt-1"],
        "display": ["Alt+1"],
    },
    {
        "id": "find",
        "group": "search",
        "label": "Find",
        "target": {"kind": "command", "id": "search.find"},
        "keys": ["ctrl-f"],
        "display": ["Ctrl+F"],
    },
    {
        "id": "star",
        "group": "navigation",
        "label": "Star Page",
        "target": {"kind": "command", "id": "nav.star"},
        "keys": [],
        "display": [],
    },
]


class MockFlowieHandler:
    """Stateful mock IPC handler mimicking `flowie-debug` JSON-RPC responses."""

    TODAY_FULL_ID = "20261211000040008000000000000001"
    TODAY_SHORT_ID = "20261211"

    def __init__(self) -> None:
        self.calls: list[tuple[str, dict]] = []
        self.zoom: str = "home"
        self.focused: str | None = None
        self.toast: str | None = None
        self.toast_during_capture: list[tuple[str, str | None]] = []
        self._created_seq = 0

    def handle(self, method: str, params: dict) -> str:
        self.calls.append((method, params))
        if method == "shot.idle":
            return "idle"
        if method == "shot.shortcuts":
            return json.dumps(SAMPLE_SHORTCUTS)
        if method == "shot.toast":
            text = str(params.get("text") or "").strip()
            self.toast = text or None
            return "toast" if self.toast else "cleared"
        if method == "shot.state":
            return json.dumps(
                {
                    "nodes": 120,
                    "roots": 3,
                    "saved_searches": 0,
                    "templates": 0,
                    "hide_completed": False,
                    "route": "node",
                    "zoom": self.zoom,
                    "display_rows": 12,
                    "query": "",
                    "sidebar_open": False,
                    "sidebar_width": 272,
                    "reading_mode": False,
                    "toast": self.toast,
                }
            )
        if method == "shot.zoom":
            target = str(params.get("id", "home"))
            self.zoom = self.TODAY_FULL_ID if target == "today" else target
            self.focused = None
            self.toast = None
            return "zoomed"
        if method == "shot.calendar_open_day":
            self.zoom = self.TODAY_FULL_ID
            self.focused = uuid4().hex
            return "calendar_day"
        if method == "shot.inline_query":
            return json.dumps({"page": params.get("page", 0), "page_count": 3, "total": 50})
        if method in {"shot.palette", "shot.search", "shot.settings", "shot.calendar"}:
            self.toast = None
            return "ok"
        if method == "shot.wipe":
            self.zoom = "home"
            self.focused = None
            self.toast = None
            return "wiped"
        if method == "shot.insert_image":
            return "inserted"
        if method == "shot.capsule":
            if params.get("close"):
                return "closed"
            if params.get("confirm"):
                return "confirmed"
            return "capsule"
        if method == "read":
            return "# Node\n"
        if method == "update":
            return "updated"
        if method == "search":
            return "0 matches"
        if method == "shot.caret":
            self.focused = str(params["id"])
            return "caret"
        if method == "shot.cmd":
            cmd_id = params.get("id")
            if cmd_id == "edit.newline":
                self._created_seq += 1
                self.focused = f"aa00bb00cc004000800000000000{self._created_seq:04x}"
            elif cmd_id == "search.escape":
                self.focused = None
            return "dispatched"
        if method == "create":
            self._created_seq += 1
            nid = f"bb00cc00dd004000800000000000{self._created_seq:04x}"
            return f"Created - . [id:{nid}]"
        if method == "current":
            lines = [f"Page: Today  [id:{self.zoom[:8] if self.zoom != 'home' else 'home'}]"]
            if self.focused:
                lines.append(f"Focused bullet: .  [id:{self.focused[:8]}]  — in Home")
            return "\n".join(lines)
        if method == "shot.capture":
            self.toast_during_capture.append((Path(params["out_path"]).name, self.toast))
            Path(params["out_path"]).write_bytes(b"PNG")
            return json.dumps({"width": 1440, "height": 900, "draw_ms": 1.2, "render_ms": 2.4, "quad_count": 320})
        if method == "shot.row_bounds":
            return json.dumps({"x": 100, "y": 200, "w": 600, "h": 32})
        return "ok"


class MockTransport:
    """Cross-platform in-memory `ByteTransport` backed by `MockFlowieHandler`."""

    def __init__(self, handler: MockFlowieHandler) -> None:
        self.handler = handler
        self._in_buf = bytearray()
        self._out_buf = bytearray()
        self.closed = False

    def write(self, data: bytes) -> None:
        if self.closed:
            raise ConnectionError("MockTransport is closed")
        self._in_buf.extend(data)
        while b"\n" in self._in_buf:
            nl = self._in_buf.index(b"\n")
            req = json.loads(bytes(self._in_buf[:nl]).decode("utf-8"))
            del self._in_buf[: nl + 1]
            res = self.handler.handle(req["method"], req.get("params", {}))
            reply = json.dumps({"id": req["id"], "result": res, "error": None}) + "\n"
            self._out_buf.extend(reply.encode("utf-8"))

    def read(self, size: int = 65536) -> bytes:
        if not self._out_buf:
            return b""
        chunk = bytes(self._out_buf[:size])
        del self._out_buf[:size]
        return chunk

    def close(self) -> None:
        self.closed = True


class MockFlowieUnixServer:
    """Minimal newline-delimited JSON-RPC server over AF_UNIX."""

    def __init__(self, sock_path: Path) -> None:
        self.handler = MockFlowieHandler()
        self._sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self._sock.bind(str(sock_path))
        self._sock.listen(1)
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._serve, daemon=True)

    def start(self) -> None:
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        self._sock.close()
        self._thread.join(timeout=2.0)

    def _serve(self) -> None:
        try:
            conn, _ = self._sock.accept()
        except OSError:
            return
        with conn:
            buf = bytearray()
            while not self._stop.is_set():
                chunk = conn.recv(65536)
                if not chunk:
                    break
                buf.extend(chunk)
                while b"\n" in buf:
                    nl = buf.index(b"\n")
                    req = json.loads(bytes(buf[:nl]).decode("utf-8"))
                    del buf[: nl + 1]
                    res = self.handler.handle(req["method"], req.get("params", {}))
                    reply = json.dumps({"id": req["id"], "result": res, "error": None}) + "\n"
                    conn.sendall(reply.encode("utf-8"))


class PromoDatabaseTest(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.source = Path(tmp.name)
        self.copy = self.source / "copy"
        self.db = sqlite3.connect(self.source / "flowie.sqlite")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
            CREATE TABLE nodes (id BLOB PRIMARY KEY, parent BLOB, text TEXT, rank TEXT,
                                collapsed INTEGER, star TEXT, deleted_at INTEGER);
        """)

    def add_node(self, parent: bytes, title: str) -> bytes:
        node = uuid4().bytes
        self.db.execute("INSERT INTO nodes VALUES (?, ?, ?, ?, 0, '', NULL)", (node, parent, title, title))
        return node

    def add_import(self, title: str) -> dict[str, str]:
        root = self.add_node(bytes(16), title)
        fast = self.add_node(root, "Fast inverse square root")
        algo = self.add_node(fast, "Algorithm")
        approx = self.add_node(algo, "First approximation of the result")
        qm = self.add_node(root, "Quantum mechanics")
        math = self.add_node(qm, "Mathematical formulation")
        self.add_node(math, r"$\hbar$ is the reduced Planck constant")
        equation = self.add_node(math, r"$i\hbar {\frac {d}{dt}} \psi (t) =H \psi (t).$")
        return {
            "wiki": root.hex(), "wiki_title": title, "article_count": "2",
            "fast_inv": fast.hex(), "algorithm": algo.hex(), "first_approx": approx.hex(),
            "qm": qm.hex(), "schrodinger": equation.hex(),
        }

    def test_import_with_new_ids_and_tutorial(self) -> None:
        expected = self.add_import("Renamed outline")
        tutorial = self.add_node(bytes(16), "Tutorial")
        self.add_node(tutorial, "Lesson")
        self.db.execute("INSERT INTO meta VALUES ('tutorial', ?)", (tutorial.hex(),))
        self.db.commit()
        ids = prepare_en_db(self.source, self.copy)
        with closing(sqlite3.connect(ids.pop("db_path"))) as copy:
            self.assertEqual(copy.execute("SELECT count(*) FROM nodes").fetchone()[0], 8)
            self.assertIsNone(copy.execute("SELECT value FROM meta WHERE key='tutorial'").fetchone())
        self.assertEqual(ids, expected)
        self.assertEqual(self.db.execute("SELECT count(*) FROM nodes").fetchone()[0], 10)

    def test_import_without_tutorial(self) -> None:
        expected = self.add_import("Another filename")
        self.add_node(bytes(16), "Mathematical formulation")
        self.db.commit()
        ids = prepare_en_db(self.source, self.copy)
        ids.pop("db_path")
        self.assertEqual(ids, expected)

    def test_reuse_follows_source_file(self) -> None:
        self.add_import("Original")
        self.db.commit()
        prepare_en_db(self.source, self.copy)
        other = self.source / "another outline.sqlite"
        with closing(sqlite3.connect(other)) as db:
            self.db.backup(db)
            db.execute("UPDATE nodes SET text='Other' WHERE text='Original'")
            db.commit()
        ids = prepare_en_db(other, self.copy, reuse=True)
        self.assertEqual(ids["wiki_title"], "Other")
        with closing(sqlite3.connect(ids["db_path"])) as db:
            db.execute("UPDATE nodes SET text='Reused' WHERE text='Other'")
            db.commit()
        self.assertEqual(prepare_en_db(other, self.copy, reuse=True)["wiki_title"], "Reused")

    @mock.patch("run_promo.launch_and_record")
    def test_recording_paths(self, launch: mock.Mock) -> None:
        repo = self.source / "flowie"
        run_promo.main(["--repo-root", str(repo), "--db", str(self.source)])
        self.assertEqual(launch.call_args.kwargs["repo_root"], repo.resolve())
        self.assertEqual(launch.call_args.kwargs["source_db"], (self.source / "flowie.sqlite").resolve())
        run_promo.main(["--db", str(self.source / "flowie.sqlite")])
        self.assertEqual(launch.call_args.kwargs["repo_root"], Path(run_promo.__file__).resolve().parent.parent)
        run_promo.main(["--script", "promo.scripts.site_video:show"])
        self.assertIsNone(launch.call_args.kwargs["source_db"])

    @mock.patch("run_promo.launch_and_record")
    def test_database_errors_before_recording(self, launch: mock.Mock) -> None:
        with mock.patch("sys.stderr"):
            for args in ([], ["--db", str(self.source / "missing.sqlite")]):
                with self.assertRaises(SystemExit) as error:
                    run_promo.main(args)
                self.assertEqual(error.exception.code, 2)
        launch.assert_not_called()

    def test_launch_storyboard_uses_resolved_outline(self) -> None:
        self.add_import("Renamed outline")
        self.db.commit()
        ids = prepare_en_db(self.source, self.copy)
        handler = MockFlowieHandler()
        with RpcClient(MockTransport(handler)) as rpc, mock.patch("promo.director.time.sleep"):
            director = Director(rpc, self.copy)
            director.load_shortcuts()
            launch_show.run(director, ShowContext(ids=ids))
        captions = [frame.caption for frame in director.frames]
        self.assertTrue(any("120 nodes loaded" in text for text in captions))
        self.assertTrue(any("12 rows" in text for text in captions))
        self.assertTrue(any("Renamed outline" in text and "2 articles" in text for text in captions))
        self.assertIn(("shot.scroll", {"id": ids["schrodinger"]}), handler.calls)

    def test_missing_or_duplicate_import(self) -> None:
        self.add_node(bytes(16), "Fast inverse square root")
        self.db.commit()
        with self.assertRaisesRegex(RuntimeError, "found 0"):
            prepare_en_db(self.source, self.copy)
        self.add_import("A")
        self.add_import("B")
        self.db.commit()
        with self.assertRaisesRegex(RuntimeError, "found 2"):
            prepare_en_db(self.source, self.copy)


class PromoSmokeTest(unittest.TestCase):
    def test_director_shortcuts_manifest_and_preview(self) -> None:
        preview_tpl = Path(__file__).resolve().parent.parent / "preview.html"
        self.assertTrue(preview_tpl.is_file(), f"Missing preview template at {preview_tpl}")

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            frames_dir = root / "frames"
            handler = MockFlowieHandler()
            with RpcClient(MockTransport(handler)) as rpc:
                director = Director(rpc, frames_dir)
                reg = director.load_shortcuts()
                self.assertEqual(reg.for_op("palette_open").id, "jump")
                self.assertEqual(reg.for_command("outline.expand_level", {"level": 1}).id, "level-1")

                sb = Storyboard("Smoke")

                @sb.act("intro", "Intro Act")
                def act_intro(d: Director, ctx: ShowContext) -> None:
                    d.snap("Opening frame", hold=100)
                    d.palette_open("", caption="Quick Jump", anim=33, hold=33)
                    d.zoom(ctx.ids["wiki"], caption="Zoom wiki", anim=33, hold=33)
                    d.fold(ctx.ids["wiki"], True, caption="Collapse", anim=33, hold=33)
                    d.cmd_anim("outline.expand_level", {"level": 1}, caption="Level 1", anim=33, hold=33)
                    with d.hover_link(ctx.ids["qm"], ctx.ids["wiki"], caption="Peek QM", anim=33, hold=33):
                        pass

                @sb.act("skipped", "Should Be Filtered")
                def act_skipped(d: Director, _ctx: ShowContext) -> None:
                    raise AssertionError("Filtered act should not execute")

                sb.run(director, ShowContext(ids={"wiki": "aaa", "qm": "bbb"}), only={"intro"})

            self.assertEqual(director.frames[0].act, "Act 1 · Intro Act")
            self.assertTrue(director.frames[0].slug.startswith("act1_01_"))
            self.assertIsNone(director.frames[0].shortcut)
            self.assertEqual(director.frames[1].shortcut["id"], "jump")
            self.assertEqual(director.frames[1].shortcut["primary"], "Ctrl+K")
            self.assertEqual(director.frames[2].shortcut["id"], "zoom-in")
            self.assertEqual(director.frames[3].shortcut["id"], "collapse")
            self.assertEqual(director.frames[4].shortcut["id"], "level-1")
            self.assertIsNone(handler.toast)
            by_file = dict(handler.toast_during_capture)
            self.assertEqual(by_file[Path(director.frames[1].path).name], "Ctrl+K · Quick Jump")
            self.assertEqual(by_file[Path(director.frames[4].path).name], "Alt+1 · Expand Level 1")

            hover_calls = [p for m, p in handler.calls if m == "shot.hover_link"]
            self.assertEqual(len(hover_calls), 2)
            self.assertTrue(hover_calls[-1].get("close"))

            manifest = assemble_outputs(
                root,
                director.frames,
                preview_template=preview_tpl,
                shortcuts=director.shortcuts.to_manifest_dict(),
            )
            self.assertEqual(manifest["unique_frames"], len(director.frames))
            self.assertEqual(manifest["shortcuts"]["op_bindings"]["palette_open"], "jump")
            self.assertTrue((root / "manifest.json").is_file())
            self.assertTrue((root / "frames.ffconcat").is_file())
            preview_html = (root / "preview.html").read_text(encoding="utf-8")
            self.assertIn('"op_bindings"', preview_html)
            self.assertIn('id="kbd"', preview_html)

    def test_shot_toast_auto_unbound_custom_and_suppression(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            handler = MockFlowieHandler()
            with RpcClient(MockTransport(handler)) as rpc:
                d = Director(rpc, root / "frames")
                d.load_shortcuts()
                with d.act("toast", "Toast Test"):
                    d.palette_open("", caption="Jump", anim=33, hold=0)
                    d.star("aaa", caption="Star unbound", anim=33, hold=0)
                    d.snap("Custom toast", hold=33, toast="Custom HUD")
                    d.zoom("aaa", caption="Suppress via shortcut", anim=33, hold=0, shortcut="")
                    d.zoom("aaa", caption="Suppress via toast", anim=33, hold=0, toast=False)
                    d.zoom("aaa", caption="Click open", anim=33, hold=0, shortcut="", toast="Click")
                    with mock.patch("promo.director.time.sleep", return_value=None):
                        d.type_search("qm", caption="Find")

            self.assertIsNone(handler.toast)
            toast_calls = [p for m, p in handler.calls if m == "shot.toast"]
            self.assertEqual(
                toast_calls,
                [
                    {"text": "Ctrl+K · Quick Jump"},
                    {},
                    {"text": "Custom HUD"},
                    {},
                    {"text": "Click"},
                    {},
                    {"text": "Ctrl+F · Find"},
                    {},
                ],
            )
            by_file = dict(handler.toast_during_capture)
            expected_anim_ticks = 1 + (int(round(DEFAULT_SHORTCUT_HOLD_MS / FRAME_MS)) if DEFAULT_SHORTCUT_HOLD_MS > 0 else 0)
            expected_snap_ticks = ms_to_ticks(33 + DEFAULT_SHORTCUT_HOLD_MS)

            self.assertEqual(by_file[Path(d.frames[0].path).name], "Ctrl+K · Quick Jump")
            self.assertEqual(d.frames[0].ticks, expected_anim_ticks)
            self.assertIsNone(by_file[Path(d.frames[1].path).name])  # unbound `star`
            self.assertEqual(d.frames[1].ticks, 1)
            self.assertEqual(by_file[Path(d.frames[2].path).name], "Custom HUD")
            self.assertEqual(d.frames[2].ticks, expected_snap_ticks)
            self.assertIsNone(by_file[Path(d.frames[3].path).name])  # shortcut=""
            self.assertEqual(d.frames[3].ticks, 1)
            self.assertIsNone(by_file[Path(d.frames[4].path).name])  # toast=False
            self.assertEqual(d.frames[4].ticks, 1)
            self.assertEqual(by_file[Path(d.frames[5].path).name], "Click")
            self.assertIsNone(d.frames[5].shortcut)
            self.assertEqual(d.frames[5].ticks, expected_anim_ticks)
            search_open_frames = [f for f in d.frames if "_search_" in f.slug and "_open_" in f.slug]
            search_type_frames = [f for f in d.frames if "_search_" in f.slug and "_open_" not in f.slug]
            self.assertTrue(search_open_frames)
            self.assertEqual(len(search_type_frames), 2)
            for f in search_open_frames:
                self.assertEqual(by_file[Path(f.path).name], "Ctrl+F · Find")
            self.assertEqual(search_open_frames[-1].ticks, expected_anim_ticks)
            for f in search_type_frames:
                self.assertIsNone(by_file[Path(f.path).name])

            handler2 = MockFlowieHandler()
            with RpcClient(MockTransport(handler2)) as rpc2:
                d2 = Director(rpc2, root / "frames2", show_shortcut_toast=False)
                d2.load_shortcuts()
                with d2.act("off", "Toast Off"):
                    d2.palette_open("", caption="Jump", anim=33, hold=0)
                    d2.snap("Explicit", hold=33, toast="Explicit HUD")
            self.assertEqual(
                [p for m, p in handler2.calls if m == "shot.toast"],
                [{"text": "Explicit HUD"}, {}],
            )
            self.assertEqual(d2.frames[0].ticks, 1)
            self.assertEqual(d2.frames[1].ticks, expected_snap_ticks)

            handler3 = MockFlowieHandler()
            with RpcClient(MockTransport(handler3)) as rpc3:
                d3 = Director(rpc3, root / "frames3", shortcut_hold_ms=0)
                d3.load_shortcuts()
                with d3.act("nohold", "Zero Shortcut Hold"):
                    d3.palette_open("", caption="Jump", anim=33, hold=0)
            self.assertEqual(d3.frames[0].ticks, 1)

    def test_normalize_pipe_path(self) -> None:
        self.assertEqual(normalize_pipe_path("flowie.sock"), r"\\.\pipe\flowie.sock")
        self.assertEqual(normalize_pipe_path(r"\\.\pipe\flowie.sock"), r"\\.\pipe\flowie.sock")

    def test_find_exe_requires_flowie_debug(self) -> None:
        ext = ".exe" if sys.platform == "win32" else ""
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp)
            rel_dir = repo / "target" / "release"
            rel_dir.mkdir(parents=True)
            (rel_dir / f"flowie{ext}").write_bytes(b"")
            with mock.patch.dict("os.environ", {}, clear=False):
                with self.assertRaises(FileNotFoundError):
                    find_exe(repo)
            dbg_exe = rel_dir / f"flowie-debug{ext}"
            dbg_exe.write_bytes(b"")
            self.assertEqual(find_exe(repo), dbg_exe)

    def test_page_id_uses_shot_state_full_uuid(self) -> None:
        handler = MockFlowieHandler()
        handler.zoom = uuid4().hex
        with tempfile.TemporaryDirectory() as tmp:
            with RpcClient(MockTransport(handler)) as rpc:
                director = Director(rpc, Path(tmp))
                self.assertEqual(director.page_id(), handler.zoom)
                self.assertTrue(any(m == "shot.state" for m, _ in handler.calls))

    def test_standalone_acts_preconditions(self) -> None:
        handler = MockFlowieHandler()
        with tempfile.TemporaryDirectory() as tmp:
            with RpcClient(MockTransport(handler)) as rpc:
                director = Director(rpc, Path(tmp))
                director.load_shortcuts()
                ctx = ShowContext(ids={})
                with mock.patch("promo.director.time.sleep", return_value=None):
                    launch_show.run(director, ctx, only={"math", "themes"})
        self.assertGreater(len(director.frames), 10)
        self.assertEqual(ctx.state["today_id"], MockFlowieHandler.TODAY_FULL_ID)
        self.assertTrue(any(m == "shot.zoom" and p.get("id") == "today" for m, p in handler.calls))

    def test_clean_db_and_site_video_storyboard(self) -> None:
        self.assertEqual(site_show.db_mode, "clean")
        self.assertTrue(SVG_ASSET.is_file(), f"Missing SVG asset at {SVG_ASSET}")
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            db_dir = root / "db"
            ids = prepare_clean_db(db_dir)
            self.assertEqual(Path(ids["db_path"]), db_dir / "flowie.sqlite")
            self.assertTrue((db_dir / "settings.json").is_file())
            self.assertFalse((db_dir / "flowie.sqlite").exists())

            handler = MockFlowieHandler()
            with RpcClient(MockTransport(handler)) as rpc:
                director = Director(rpc, root / "frames")
                director.load_shortcuts()
                director.wipe()
                ctx = ShowContext(ids=ids)
                with mock.patch("promo.director.time.sleep", return_value=None):
                    site_show.run(director, ctx)

        methods = [m for m, _ in handler.calls]
        self.assertIn("shot.wipe", methods)
        self.assertIn("shot.capsule", methods)
        self.assertIn("shot.insert_image", methods)
        self.assertGreater(methods.count("shot.type"), 300)
        self.assertEqual(
            [a.key for a in site_show.acts],
            ["hero", "structure", "links", "keyboard", "themes"],
        )

    @unittest.skipUnless(hasattr(socket, "AF_UNIX") and sys.platform != "win32", "AF_UNIX transport test runs on Unix")
    def test_unix_socket_transport(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sock_path = root / "flowie.sock"
            server = MockFlowieUnixServer(sock_path)
            server.start()
            try:
                with RpcClient.connect(str(sock_path), timeout_s=5.0) as rpc:
                    director = Director(rpc, root / "frames")
                    director.load_shortcuts()
                    self.assertEqual(director.page_id(), "home")
            finally:
                server.stop()


if __name__ == "__main__":
    unittest.main()
