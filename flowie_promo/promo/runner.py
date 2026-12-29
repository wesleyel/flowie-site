"""Process lifecycle runner, cross-platform executable lookup, and output assembler."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from contextlib import ExitStack
from dataclasses import asdict
from pathlib import Path
from typing import Any

from .db import prepare_clean_db, prepare_en_db
from .director import DEFAULT_SHORTCUT_HOLD_MS, FPS, FRAME_MS, Director, FrameRecord
from .ipc import RpcClient, make_endpoint
from .storyboard import ShowContext, Storyboard


def find_exe(repo_root: Path, explicit: str | None = None) -> Path:
    for raw in (explicit, os.environ.get("FLOWIE_EXE")):
        if raw:
            p = Path(raw).expanduser().resolve()
            if p.is_file():
                return p
            raise FileNotFoundError(f"Executable not found: {p}")

    ext = ".exe" if sys.platform == "win32" else ""
    candidates = [
        repo_root / "target" / "release" / f"flowie-debug{ext}",
        repo_root / "target" / "debug" / f"flowie-debug{ext}",
    ]
    for cand in candidates:
        if cand.is_file():
            return cand
    raise FileNotFoundError(f"No flowie-debug{ext} under {repo_root / 'target'}. Check --repo-root or run `cargo build --release -p flowie-debug`.")


def assemble_outputs(
    out_dir: Path,
    frames: list[FrameRecord],
    preview_template: Path | None = None,
    *,
    shortcuts: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if not frames:
        raise RuntimeError("No frames were captured")
    for obsolete in ("demo.mp4", "demo.webm", "demo.webp", "demo.gif"):
        p = out_dir / obsolete
        if p.exists():
            p.unlink()

    total_ticks = sum(f.ticks for f in frames)
    total_duration_ms = int(round(total_ticks * FRAME_MS))
    cur_tick = 0
    frame_entries: list[dict[str, Any]] = []
    for f in frames:
        entry = asdict(f)
        entry["start_tick"] = cur_tick
        entry["start_sec"] = round(cur_tick / FPS, 4)
        entry["draw_ms"] = round(f.draw_ms, 3)
        entry["render_ms"] = round(f.render_ms, 3)
        frame_entries.append(entry)
        cur_tick += f.ticks

    manifest: dict[str, Any] = {
        "fps": FPS,
        "unique_frames": len(frames),
        "total_video_frames": total_ticks,
        "total_duration_ms": total_duration_ms,
        "frames": frame_entries,
    }
    if shortcuts is not None:
        manifest["shortcuts"] = shortcuts
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    ff_lines = ["ffconcat version 1.0"]
    for f in frames:
        ff_lines.extend((f"file '{f.path}'", f"option framerate {FPS}", f"duration {f.ticks / FPS:.6f}"))
    ff_lines.extend((f"file '{frames[-1].path}'", f"option framerate {FPS}"))
    (out_dir / "frames.ffconcat").write_text("\n".join(ff_lines) + "\n", encoding="utf-8")

    if preview_template is not None and preview_template.is_file():
        tpl = preview_template.read_text(encoding="utf-8")
        (out_dir / "preview.html").write_text(
            tpl.replace("/*__MANIFEST__*/", json.dumps(manifest, ensure_ascii=False)),
            encoding="utf-8",
        )

    print(f"[out] {len(frames)} PNGs ({total_ticks} frames @ {FPS}fps = {total_duration_ms / 1000:.1f}s) -> {out_dir}")
    print(
        f"[ffmpeg] ffmpeg -f concat -safe 0 -i {out_dir / 'frames.ffconcat'} "
        f"-r {FPS} -frames:v {total_ticks} -c:v libx264 -crf 16 -pix_fmt yuv420p {out_dir / 'demo.mp4'}"
    )
    return manifest


def _shutdown_process(proc: subprocess.Popen[Any], rpc: RpcClient | None) -> None:
    if rpc is not None:
        try:
            rpc.call("shot.cmd", {"id": "app.quit"})
        except Exception:
            pass
    try:
        proc.wait(timeout=8.0)
    except subprocess.TimeoutExpired:
        proc.terminate()
        proc.wait(timeout=5.0)


def launch_and_record(
    storyboard: Storyboard,
    *,
    repo_root: Path,
    exe: str | None = None,
    source_db: Path | None = None,
    reuse_db: bool = False,
    only_acts: set[str] | None = None,
    window_size: str = "1440x900",
    preview_template: Path | None = None,
    show_shortcut_toast: bool = True,
    shortcut_hold_ms: int = DEFAULT_SHORTCUT_HOLD_MS,
) -> dict[str, Any]:
    out_root = repo_root / "target" / "promo-demo"
    db_copy_dir = out_root / "db"
    frames_dir = out_root / "frames"

    exe_path = find_exe(repo_root, exe)
    if storyboard.db_mode == "clean":
        if (db_copy_dir / ".source").exists():
            reuse_db = False
        ids = prepare_clean_db(db_copy_dir, reuse=reuse_db)
    else:
        if source_db is None:
            raise ValueError("--db is required for this storyboard")
        ids = prepare_en_db(source_db, db_copy_dir, reuse=reuse_db)

    if frames_dir.exists():
        shutil.rmtree(frames_dir)
    frames_dir.mkdir(parents=True, exist_ok=True)

    endpoint = make_endpoint("flowie-promo")
    env = {
        **os.environ,
        "FLOWIE_DB": ids["db_path"],
        "FLOWIE_SHOT_SOCKET": endpoint,
        "FLOWIE_WINDOW_SIZE": window_size,
    }
    env.setdefault("FLOWIE_SHOT_CHROME", "0")

    print(f"[launch] {exe_path} (FLOWIE_DB={ids['db_path']}, ipc={endpoint})")
    proc = subprocess.Popen([str(exe_path)], env=env, cwd=str(repo_root))

    with ExitStack() as stack:
        if sys.platform != "win32":
            sock_path = Path(endpoint)
            stack.callback(sock_path.unlink, missing_ok=True)

        try:
            rpc = stack.enter_context(RpcClient.connect(endpoint))
        except BaseException:
            _shutdown_process(proc, None)
            raise
        stack.callback(_shutdown_process, proc, rpc)

        director = Director(
            rpc,
            frames_dir,
            show_shortcut_toast=show_shortcut_toast,
            shortcut_hold_ms=shortcut_hold_ms,
        )
        director.wait_idle(min_wait=0.25)
        director.load_shortcuts()
        if storyboard.db_mode == "clean" and not reuse_db:
            director.wipe()

        ctx = ShowContext(ids=ids)
        storyboard.run(director, ctx, only=only_acts)
        manifest = assemble_outputs(
            out_root,
            director.frames,
            preview_template=preview_template,
            shortcuts=director.shortcuts.to_manifest_dict(),
        )

        if director.frames and director.capture_wall_s > 0:
            avg_ms = (director.capture_wall_s * 1000.0) / len(director.frames)
            print(f"[perf] {len(director.frames)} sync captures: avg={avg_ms:.2f}ms/frame (~{1000.0 / avg_ms:.1f} effective fps)")
        return manifest
