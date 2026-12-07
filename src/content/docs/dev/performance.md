---
title: Performance & Benchmarks
description: How Flowie keeps outlines with hundreds of thousands of nodes responsive on GPUI, plus measured Rust engine, desktop UI, and 100 MiB Wikipedia benchmarks.
---

Flowie is engineered to stay responsive when a single outline grows to hundreds of thousands of bullets—without splitting your knowledge base into separate files or sacrificing instant zoom, collapse, and search.

## Why large outlines stay fast

### Viewport-only GPU rendering on GPUI

Flowie renders natively on the GPU via [GPUI](https://gpui.rs) (through [gpui-kit](https://crates.io/crates/gpui-kit)). Each frame lays out and paints only the rows currently visible in the viewport instead of walking the entire outline tree. Whether a page holds 50 bullets or 247,000 bullets, steady-state viewport paints stay in the ~2–5 ms range.

### Exact Fenwick virtual list height map (`scrollmap`)

Outline rows have variable heights—wrapped paragraphs, headings, code blocks, inline LaTeX, and images. Flowie tracks every row's height in integer milli-pixels inside [`scrollmap`](https://crates.io/crates/scrollmap) (`HeightMap`), backed by a Fenwick tree (binary indexed tree):

- Prefix sums and scroll-offset lookups run in `O(log N)` time with zero floating-point (`f32`) accumulation drift, even across 250k–740k rows.
- Initial layout uses fast estimates and progressively refines actual measured row heights during idle frames, keeping scrollbars accurate without blocking startup or expand-all transitions.

### Flat arena + fractional indexing (`treeloom` + `midrank`) & background SQLite

The core document model stores nodes in a flat arena managed by [`treeloom`](https://crates.io/crates/treeloom), with sibling ordering encoded by [`midrank`](https://crates.io/crates/midrank) fractional keys:

- Structural edits (`create`, `move`, `indent`, `delete`) mutate the in-memory arena directly without re-indexing siblings.
- Undo records compact structural deltas (~0.6–2.6 MB even for bulk operations across 13k–54k rows) rather than cloning the whole outline.
- Dirty changes flush asynchronously in batches to a local SQLite database in WAL mode, keeping typing and navigation off disk I/O.

### Incremental search & completion caches

In-page filtering (<kbd>⌘F</kbd>) and Quick Jump (<kbd>⌘K</kbd>) reuse precomputed search and completion caches so matching across hundreds of thousands of bilingual CJK/English bullets stays interactive, even when editing directly inside live search results.

## Hardware & methodology

All measurements below were collected on the following environment:

- **Machine**: Apple M4 (10-core CPU, 16 GB unified memory), macOS
- **Toolchain & harness**: `rustc 1.98.1`, `hyperfine 2.0.0`, release builds (`--locked`)
- **Memory accounting**: We distinguish **live Rust heap** (measured with a `CountingAllocator` wrapped around `Tree` / `Workspace` allocations) from **whole-process OS peak resident set** (`memory_peak_resident`, which also includes GPU/Metal buffers, font caches, and the SQLite page cache).
- **Cold startup**: Measured end-to-end from opening the SQLite database (or importing Markdown) on disk through painting the first GPUI window frame.

## Measured results

### Core engine & SQLite scale (`flowie-core`, `large_outline`)

Benchmarks of parsing, tree import, undo delta recording, flattening, SQLite batch persistence, trash, purge, and page reclamation at two scales:

| Operation | `13,505` rows (`scale=5`) | `54,020` rows (`scale=20`) |
|---|---|---|
| Parse wiki Markdown (`38,000` rows, `6.4 MB` / `152,000` rows, `25.5 MB`) | `9.7 ms` (`26.2 MB` heap) | `21.4 ms` |
| Parse `moby_dick.opml` (`1.3 MB`, `2,701` rows) | `4.3 ms` (`3.1 MB` heap) | — |
| Import `moby_dick.opml` into `Tree` | `32.6 ms` (`11.7 MB` live `Tree` heap) | `112.6 ms` (`52.4 MB` live `Tree` heap) |
| Record full undo step | `0.6 ms` (`+0.6 MB` delta) | `2.0 ms` (`+2.6 MB` delta) |
| `flatten` (all rows expanded) | `0.6 ms` | `1.8 ms` |
| Batch save to SQLite (`16.8 MB` / `67.3 MB` DB) | `162.1 ms` | `842.1 ms` |
| Move all to Trash | `1.0 ms` | `3.3 ms` |
| Delete forever (purge) | `20.5 ms` | `171.9 ms` |
| Reclaim free SQLite pages (`16.8 → 0.9 MB` / `67.3 → 3.5 MB`) | `4.0 ms` | `21.7 ms` |

### Interactive GPUI desktop operations (`flowie-app`, `super_outline`)

Real desktop window measurements (`1280×800`) on a **247,001-node** bilingual CJK/English outline (`19,000` Wikipedia articles, `94.8 MB` SQLite database):

| Operation | Engine / Query | GPUI Render | Total |
|---|---|---|---|
| Cold open from SQLite → `NodePage` → first frame (`295.8 MB` live heap) | `577.5 ms` (`463.0` DB + `114.5` flatten) | `3.9 ms` | `581.4 ms` |
| Warm viewport render | — | `5.2 ms` | `5.2 ms` |
| Zoom in to `Wikipedia` (`19k` children, `247k` subtree) | `34.3 ms` | `2.6 ms` | `36.9 ms` |
| Zoom out to Home (`247k` visible rows) | `30.0 ms` | `2.6 ms` | `32.6 ms` |
| Zoom in to single article (`13` rows) | — | — | `6.7 ms` |
| Collapse `Wikipedia` (`247k → 1` row) | `1.1 ms` | `< 0.1 ms` | `1.1 ms` |
| Expand `Wikipedia` (`1 → 247k` rows) | `28.4 ms` | `2.6 ms` | `31.0 ms` |
| Page-wide Collapse All through first draw | `11.9 ms` | `0.2 ms` | `12.1 ms` |
| Page-wide Expand All (`247,001` rows) through first draw | `40.2 ms` | `2.6 ms` | `42.8 ms` |
| `⌘F` incremental filter (`"另外"` / `"whale"`, `142,214` hits) | `2.7 ms` / `2.6 ms` | `120.6 ms` / `93.7 ms` | `123.3 ms` / `96.3 ms` |
| `⌘K` Quick Jump (`"另外"` / `"whale"`, top 40 modal hits) | `67.4 ms` / `78.5 ms` | `13.0 ms` / `10.3 ms` | `80.4 ms` / `88.8 ms` |
| Edit typing inside active search results | — | — | `31.5 ms` |
| Clear search → restore `247k` visible rows | — | — | `34.8 ms` |
| Single-node `create` / `move_down` / `delete` on `247k` outline | `24.6` / `18.1` / `17.5 ms` | `2.8` / `2.3` / `1.3 ms` | `27.4` / `20.4` / `18.8 ms` |

### End-to-end ~100 MiB Wikipedia benchmarks (`hyperfine`)

Each dataset is timed across **20 measured runs + 2 warmups** with a cold process per run (background in [Discussion #34](https://github.com/wesleyel/flowie/discussions/34)).

#### 1. Pinned Nov 2023 public Wikimedia ~100 MiB Markdown (`just bench-wiki`)

| Dataset | Size & Nodes | `open` median (P95) | `collapse all` median (P95) | `expand all` median (P95) | Wall-clock median | Peak RSS median |
|---|---|---|---|---|---|---|
| `wiki-zh.md` | `100.0 MiB` (`740,141` nodes) | `1207.0 ms` (`1275.1 ms`) | `9.9 ms` (`10.5 ms`) | `66.8 ms` (`75.0 ms`) | `1.37 s` | `1,211 MiB` |
| `wiki-en.md` | `100.0 MiB` (`643,088` nodes) | `1084.7 ms` (`1321.9 ms`) | `19.1 ms` (`22.2 ms`) | `67.8 ms` (`74.3 ms`) | `1.25 s` | `1,174 MiB` |

#### 2. Discussion #34 user-contributed ~100 MiB Wikipedia Markdown

| Dataset | Size & Structure | `open` median (P95) | `collapse all` median (P95) | `expand all` median (P95) | Wall-clock median | Peak RSS median |
|---|---|---|---|---|---|---|
| `维基语料.md` | `96.5 MiB` (`270,337` nodes, `1` root) | `677.7 ms` (`832.2 ms`) | `4.7 ms` (`9.4 ms`) | `29.1 ms` (`41.9 ms`) | `0.76 s` | `684 MiB` |
| `goodwiki_all.md` | `94.6 MiB` (`248,316` nodes, `6,000` roots) | `520.9 ms` (`608.6 ms`) | `22.7 ms` (`34.6 ms`) | `32.7 ms` (`44.5 ms`) | `0.62 s` | `681 MiB` |

## Reproducing locally

Set up the Rust toolchain first (see [Building from Source](/dev/building/)). For the end-to-end Wikipedia harness, also install Python 3, [`just`](https://github.com/casey/just), and [`hyperfine`](https://github.com/sharkdp/hyperfine).

```bash
# 1. Core engine & SQLite benchmarks (default scale=5: 13,505 rows)
just bench-core
FLOWIE_BENCH_SCALE=20 just bench-core   # scale=20: 54,020 rows

# 2. Interactive GPUI desktop benchmark (247,001 bilingual nodes)
just bench-app

# 3. End-to-end ~100 MiB public Wikimedia benchmark (fetches pinned Nov 2023 corpus automatically)
just bench-wiki

# 4. Run the Wikipedia harness against your own Chinese/English Markdown files
python3 scripts/bench/wikipedia.py <zh.md> <en.md>
```

Each Wikipedia benchmark run writes input SHA-256 hashes, node counts, `wall-clock.json`, and per-phase median / P95 latencies under `target/bench-data/results/`.
