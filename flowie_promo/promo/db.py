"""Database preprocessing for clean, repeatable Flowie promo runs."""

from __future__ import annotations

import json
import shutil
import sqlite3
from collections import deque
from pathlib import Path
from uuid import UUID

FAST_INV = "Fast inverse square root"
QUANTUM = "Quantum mechanics"

DEFAULT_PROMO_SETTINGS: dict[str, object] = {
    "theme": "light",
    "light_theme": "flowie-light",
    "dark_theme": "flowie-dark",
    "accent": "",
    "keys": {},
    "author": {"id": "d9c430fd-b77e-44dd-8d89-2d1f85865d18", "name": "Promo"},
    "agent": "read-write",
    "agent_follow_edits": False,
    "content_width": "medium",
    "line_spacing": "normal",
    "language": "en",
    "smooth_scroll": True,
    "sidebar_open": False,
    "sidebar_width": 272,
    "seen_version": "1.2.3",
    "whats_new_after_updates": False,
}


def delete_subtree_bfs(cur: sqlite3.Cursor, root_id: bytes) -> int:
    queue, to_delete = deque([root_id]), []
    while queue:
        nid = queue.popleft()
        to_delete.append(nid)
        for (cid,) in cur.execute("SELECT id FROM nodes WHERE parent = ?", (nid,)):
            queue.append(cid)
    cur.executemany("DELETE FROM nodes WHERE id = ?", [(nid,) for nid in to_delete])
    return len(to_delete)


def find_import_root(cur: sqlite3.Cursor) -> tuple[bytes, str]:
    """The Markdown filename can change, but these articles share one top-level parent."""
    roots = cur.execute(
        "SELECT id, text FROM nodes WHERE parent = zeroblob(16) AND deleted_at IS NULL "
        "AND id IN (SELECT parent FROM nodes WHERE text IN (?, ?) AND deleted_at IS NULL "
        "GROUP BY parent HAVING count(DISTINCT text) = 2)",
        (FAST_INV, QUANTUM),
    ).fetchall()
    if len(roots) != 1:
        raise RuntimeError(f"Expected one top-level import containing {FAST_INV!r} and {QUANTUM!r} in en_db, found {len(roots)}")
    return roots[0]


def find_child_hex(cur: sqlite3.Cursor, parent_bytes: bytes, title: str) -> str:
    rows = cur.execute(
        "SELECT hex(id) FROM nodes WHERE parent = ? AND text = ? AND deleted_at IS NULL",
        (parent_bytes, title),
    ).fetchall()
    if len(rows) != 1:
        raise RuntimeError(f"Expected one {title!r} under parent {parent_bytes.hex()} in en_db, found {len(rows)}")
    return rows[0][0].lower()


def prepare_en_db(source: Path, target_dir: Path, *, reuse: bool = False) -> dict[str, str]:
    """Normalize a recording copy of the supplied Flowie database."""
    source = source.expanduser()
    if source.is_dir():
        source = source / "flowie.sqlite"
    source = source.resolve()
    if not source.is_file():
        raise FileNotFoundError(f"Source database missing: {source}")
    if source.is_relative_to(target_dir.resolve()):
        raise ValueError("Source database must be outside the recording copy directory")

    db_path = target_dir / "flowie.sqlite"
    marker = target_dir / ".source"
    if not (reuse and db_path.is_file() and marker.is_file() and Path(marker.read_text(encoding="utf-8")) == source):
        if target_dir.exists():
            shutil.rmtree(target_dir)
        target_dir.mkdir(parents=True, exist_ok=True)
        for suffix in ("", "-wal", "-shm"):
            src = source.with_name(source.name + suffix)
            if src.is_file():
                shutil.copy2(src, target_dir / (db_path.name + suffix))
        images = source.parent / "images"
        if images.is_dir():
            shutil.copytree(images, target_dir / "images")
        marker.write_text(str(source), encoding="utf-8")

    conn = sqlite3.connect(str(db_path))
    try:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        cur = conn.cursor()

        tut_row = cur.execute("SELECT value FROM meta WHERE key = 'tutorial'").fetchone()
        deleted_count = 0
        if tut_row:
            try:
                tut_bytes = UUID(str(tut_row[0]).strip()).bytes
            except ValueError:
                print("[prep] Ignoring invalid tutorial ID")
            else:
                if cur.execute("SELECT 1 FROM nodes WHERE id = ?", (tut_bytes,)).fetchone():
                    deleted_count = delete_subtree_bfs(cur, tut_bytes)

        cur.execute("DELETE FROM meta WHERE key IN ('tutorial', 'scroll', 'window')")
        cur.execute(
            "INSERT INTO meta(key, value) VALUES ('zoom', '00000000000000000000000000000000') "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value"
        )

        wiki_bytes, wiki_title = find_import_root(cur)
        article_count = cur.execute("SELECT count(*) FROM nodes WHERE parent = ? AND deleted_at IS NULL", (wiki_bytes,)).fetchone()[0]
        cur.execute("UPDATE nodes SET collapsed = 0, star = '' WHERE id = ?", (wiki_bytes,))

        fast_inv_hex = find_child_hex(cur, wiki_bytes, FAST_INV)
        algo_hex = find_child_hex(cur, bytes.fromhex(fast_inv_hex), "Algorithm")
        first_approx_hex = find_child_hex(cur, bytes.fromhex(algo_hex), "First approximation of the result")
        qm_hex = find_child_hex(cur, wiki_bytes, QUANTUM)
        qm_math_hex = find_child_hex(cur, bytes.fromhex(qm_hex), "Mathematical formulation")
        schrodinger_row = cur.execute(
            "SELECT hex(id) FROM nodes WHERE parent = ? AND text LIKE ? AND deleted_at IS NULL ORDER BY rank LIMIT 1",
            (bytes.fromhex(qm_math_hex), r"$i\hbar %"),
        ).fetchone()
        if not schrodinger_row:
            raise RuntimeError("Expected Schrödinger equation under Quantum mechanics / Mathematical formulation in en_db")

        conn.commit()
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        total_nodes = cur.execute("SELECT count(*) FROM nodes WHERE deleted_at IS NULL").fetchone()[0]
    finally:
        conn.close()

    (target_dir / "settings.json").write_text(json.dumps(DEFAULT_PROMO_SETTINGS, indent=2) + "\n", encoding="utf-8")
    print(f"[prep] Ready at {db_path} (removed {deleted_count} tutorial nodes, {total_nodes:,} active nodes)")
    return {
        "db_path": str(db_path),
        "wiki": wiki_bytes.hex().lower(),
        "wiki_title": wiki_title,
        "article_count": f"{article_count:,}",
        "fast_inv": fast_inv_hex,
        "algorithm": algo_hex,
        "first_approx": first_approx_hex,
        "qm": qm_hex,
        "schrodinger": schrodinger_row[0].lower(),
    }


def prepare_clean_db(target_dir: Path, *, reuse: bool = False) -> dict[str, str]:
    """Prepare a clean scratch workspace directory (`flowie.sqlite` + `settings.json`)."""
    db_path = target_dir / "flowie.sqlite"
    if not (reuse and db_path.is_file()):
        if target_dir.exists():
            shutil.rmtree(target_dir)
        target_dir.mkdir(parents=True, exist_ok=True)
    (target_dir / "settings.json").write_text(json.dumps(DEFAULT_PROMO_SETTINGS, indent=2) + "\n", encoding="utf-8")
    print(f"[prep] Clean scratch database ready at {db_path}")
    return {"db_path": str(db_path)}
