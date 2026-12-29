#!/usr/bin/env python3
"""CLI entrypoint for Flowie cross-platform 30fps promo renderer."""

from __future__ import annotations

import argparse
import importlib
import sys
from pathlib import Path

from promo.runner import launch_and_record
from promo.storyboard import Storyboard


def load_storyboard(spec: str) -> Storyboard:
    module_name, _, attr = spec.partition(":")
    attr = attr or "show"
    mod = importlib.import_module(module_name)
    obj = getattr(mod, attr)
    if not isinstance(obj, Storyboard):
        raise TypeError(f"{spec!r} resolved to {type(obj).__name__}, expected Storyboard")
    return obj


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description="Record 30fps lossless PNG promo frames for Flowie.",
        epilog="Place this project directly inside the Flowie repository or pass --repo-root /path/to/flowie.",
    )
    ap.add_argument("--script", default="promo.scripts.launch_1_2:show", help="Storyboard module:attr to execute")
    ap.add_argument("--exe", help="Path to flowie-debug executable")
    ap.add_argument("--db", type=Path, help="Source SQLite file or directory containing flowie.sqlite (required for the launch promo)")
    ap.add_argument("--reuse-db", action="store_true", help="Reuse the recording copy for the same source database")
    ap.add_argument("--acts", help="Comma-separated act keys to run (e.g. scale,math,themes)")
    ap.add_argument("--list-acts", action="store_true", help="List available acts in the selected storyboard and exit")
    ap.add_argument("--window-size", default="960x640", help="Window dimensions WxH (default: 1440x900)")
    ap.add_argument("--repo-root", type=Path, help="Flowie repository root for executable lookup and output (default: parent of this project)")
    ap.add_argument("--no-shortcut-toast", action="store_true", help="Disable on-screen shot.toast overlays for shortcut-bound actions")
    ap.add_argument(
        "--shortcut-hold-ms",
        type=int,
        default=1000,
        help="Extra visual hold in ms when a shortcut toast is displayed (default: 1000)",
    )
    args = ap.parse_args(argv)

    storyboard = load_storyboard(args.script)
    if args.list_acts:
        print(f"Storyboard: {storyboard.name}")
        for idx, act in enumerate(storyboard.acts, start=1):
            print(f"  {idx}. [{act.key}] {act.title}")
        return 0

    if storyboard.db_mode != "clean" and args.db is None:
        ap.error("--db is required for this storyboard")
    if storyboard.db_mode == "clean" and args.db is not None:
        ap.error("--db cannot be used with a clean storyboard")

    script_dir = Path(__file__).resolve().parent
    repo_root = args.repo_root.expanduser().resolve() if args.repo_root else script_dir.parent
    if args.db is not None:
        source = args.db.expanduser()
        args.db = (source / "flowie.sqlite" if source.is_dir() else source).resolve()
        if not args.db.is_file():
            ap.error(f"--db file not found: {args.db}")
        if args.db.is_relative_to((repo_root / "target" / "promo-demo").resolve()):
            ap.error("--db must be outside the promo output directory")
    preview_tpl = script_dir / "preview.html"
    only_acts = {k.strip() for k in args.acts.split(",") if k.strip()} if args.acts else None

    launch_and_record(
        storyboard,
        repo_root=repo_root,
        exe=args.exe,
        source_db=args.db,
        reuse_db=args.reuse_db,
        only_acts=only_acts,
        window_size=args.window_size,
        preview_template=preview_tpl if preview_tpl.is_file() else None,
        show_shortcut_toast=not args.no_shortcut_toast,
        shortcut_hold_ms=args.shortcut_hold_ms,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
