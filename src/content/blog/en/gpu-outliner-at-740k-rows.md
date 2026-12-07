---
title: "How Flowie Renders 740,000 Bullets at 120fps: Rust, GPUI, Fenwick Trees, and Movable-Tree CRDTs"
description: "Why browser-based outliners hit a wall at ten thousand nodes, how integer milli-pixel Fenwick trees eliminate floating-point scroll drift, and how we typeset live LaTeX and sync offline trees without a DOM."
pubDate: 2026-12-07
lang: en
slugId: gpu-outliner-at-740k-rows
tags:
  - rust
  - gpui
  - data-structures
  - crdt
  - latex
---

An outliner looks deceptively simple until you put your entire working life into one tree.

At 500 bullets, almost any architecture feels instant. At 10,000 bullets—a couple of years of daily journals, reading notes, inline formulas, and nested project plans—most Electron and WebView outliners start dropping frames. Expanding a deep branch stalls the main thread; dragging a scrollbar jumps erratically as variable-height paragraphs reflow; typing inside a filtered search view lags behind your fingers; and syncing offline edits across two devices risks either silent overwrites or tree cycles.

When I started building **Flowie**, I wanted a single local SQLite outline to stay crisp at **hundreds of thousands of bullets**—without forcing users to shard their thoughts into thousands of tiny files, without accounts or cloud lock-in, and without sacrificing rich typography like live `$…$` LaTeX math.

This post walks through the four architectural pieces that make that work—and the four standalone Rust crates ([`scrollmap`](https://crates.io/crates/scrollmap), [`mathglyph`](https://crates.io/crates/mathglyph), [`treeloom`](https://crates.io/crates/treeloom), and [`midrank`](https://crates.io/crates/midrank), all dual-licensed under `MIT OR Apache-2.0`) we extracted along the way.

![Flowie showcase: nested outlining, live inline LaTeX, SVG charts, backlinks, and dark themes](https://media.flowie.org/demo.gif)

---

## 1. Bypassing the DOM: Viewport-Only Rendering on GPUI

In a browser DOM, every mounted row carries style resolution, box layout, accessibility nodes, and hit-testing overhead. Even with JS virtual scrolling, mixing wrapped CJK/Latin text, inline code pills, and math formulas forces synchronous `getBoundingClientRect()` readbacks—triggering layout thrashing right in the middle of a scroll gesture.

Flowie bypasses the DOM completely. Its desktop and browser UI is written in Rust on [GPUI](https://gpui.rs) (via `gpui-kit`), issuing GPU primitives directly to Metal on macOS, DirectX/Vulkan on Windows and Linux, and WebGPU/WebGL2 via WebAssembly in the browser.

Each frame follows a strict budget:

1. Query the visible byte/row slice `[first_row..last_row]` intersecting the current scroll offset in `O(log N)` time.
2. Shape text runs and paint **only those ~25–45 visible rows**.
3. Never walk the full outline tree on the render path.

On an Apple M4, painting a warm frame on a **247,001-node** bilingual outline takes **`2.6–5.2 ms`**—well inside a `8.33 ms` 120Hz ProMotion frame budget, whether the page has 50 rows or a quarter-million rows expanded.

---

## 2. Eliminating `f32` Scroll Drift with Integer Fenwick Trees (`scrollmap`)

Virtualizing a list of fixed-height 28px rows is trivial: `row_index = (scroll_y / 28.0).floor()`. Virtualizing an outliner is hard because **every row has a different height**—multi-line notes, headings, display `$$…$$` equations, code blocks, and captioned SVG diagrams—and any edit or window resize can change heights dynamically.

Two classic bugs plague variable-height virtual lists:

1. **Linear prefix scans (`O(N)`)**: Summing `heights[0..i]` to map a scrollbar thumb position to a row takes milliseconds per frame once `N > 100,000`.
2. **IEEE-754 `f32` rounding drift**: A 32-bit float only has **24 bits of significand** (`16,777,216`). At 740,000 rows averaging ~32px tall, total document height exceeds `23,600,000` pixels—past `2^24`, `f32` can no longer represent `1.0 px` increments. Incremental `total += new_h - old_h` updates accumulate rounding drift until the bottom of the document either clips rows or leaves blank space.

We solved both in [`scrollmap`](https://crates.io/crates/scrollmap) by storing every row's height in **integer milli-pixels (`1 px = 1,000 mpx`, backed by `i64`)** inside a **Fenwick tree (Binary Indexed Tree)**:

```text
Index (1-based):   1      2      3      4      5      6      7      8
                   │      ▲      │      ▲      │      ▲      │      ▲
                   └──────┤      └──────┤      └──────┤      └──────┘
                          └─────────────┤             │
                                        └─────────────┴──────────────► O(log N) prefix & binary-lifting search
```

```rust
// Exact integer milli-pixels: zero IEEE-754 drift at any document scale.
pub const MPX_PER_PX: i64 = 1_000;

impl HeightMap {
    /// Update a single row's measured height in O(log N).
    pub fn set_px(&mut self, row: usize, height_px: f32) {
        let next_mpx = (f64::from(height_px) * MPX_PER_PX as f64).round() as i64;
        let delta = next_mpx - self.rows[row];
        if delta != 0 {
            self.rows[row] = next_mpx;
            self.add_fenwick(row + 1, delta);
        }
    }

    /// Map a pixel scroll offset to (row_index, intra_row_offset_px) via O(log N) bit-lifting.
    pub fn row_at_offset(&self, y_px: f32) -> (usize, f32) { /* ... */ }
}
```

When you open or expand 740,000 rows at once, Flowie doesn't block startup measuring 740,000 paragraphs:

- **Fast structural estimate (`O(N)` linear pass, ~1.8 ms for 54k rows)**: Initializes the Fenwick tree from character length and block kind so the scrollbar is immediately proportional.
- **Viewport-exact + idle refinement**: Visible rows write back exact measured heights during paint (`O(log N)`), while an idle background cursor refines off-screen neighbors without waking or jittering the overlay scrollbar.

---

## 3. Native Vector LaTeX Without a WebView (`mathglyph`)

Most note apps render math by spinning up KaTeX or MathJax inside a browser engine, generating hundreds of nested `<span>` nodes per formula. In a GPU-rendered Rust app, rasterizing formulas into textures looks blurry on Retina displays and stalls scrolling, while embedding a WebView defeats the entire point of native GPUI.

Flowie pairs [RaTeX](https://github.com/erweixin/RaTeX)'s TeX layout engine with bundled KaTeX OpenType math fonts inside [`mathglyph`](https://crates.io/crates/mathglyph):

- Every glyph, fraction rule, radical sign, and delimiter is laid out in pure Rust into positioned vector glyphs and rules, then painted directly onto GPUI's scene graph at native Retina resolution.
- **Cursor-aware inline folding**: When you type `$R = e^{-t/S}$` or `$$P(H \mid E) = \frac{P(E \mid H)\,P(H)}{P(E)}$$`, the formula stays typeset inline while you edit surrounding text, expanding back to raw LaTeX **only when the caret or selection touches its span**—with zero line-jump or separate preview pane.

---

## 4. Offline Tree Sync Without Cycles (`treeloom` + `midrank`)

Syncing plain files is easy; syncing a **mutable hierarchy** where two offline devices can concurrently edit text, check off a to-do, and move subtrees under each other is subtle. If Device A moves `Project X` under `Archive` while Device B offline moves `Archive` under `Project X`, naive last-write-wins parent pointers create a **detached cycle** (`Project X ⇄ Archive`) unreachable from the root.

Flowie's sync engine separates ordering, topology, and field values into two zero-IO crates:

1. **Cycle-free movable-tree CRDT (`treeloom`)**: Implements Martin Kleppmann's *Highly-Available Move Operation for Replicated Trees* ordered by **Hybrid Logical Clocks (HLC)**. Concurrent moves replay in deterministic global HLC order, temporarily undoing and re-applying operations whenever a move would introduce an ancestor cycle—mathematically guaranteeing every replica converges to the **exact same cycle-free tree**.
2. **Concurrent-safe Base-62 fractional indexing (`midrank`)**: Sibling order is stored as compact ASCII byte-sorted fractional keys (`"V"`, `"V0"`, `"Vm"`…). Reordering a bullet among 10,000 siblings mutates **one node** (`O(1)`) instead of renumbering 9,999 rows, and deterministic jitter prevents key collisions when two devices insert at the exact same spot offline.
3. **Field-by-field merge + Conflict Copies**: `text`, `note`, `completed`, `kind`, and `collapsed` each track independent HLC timestamps. Checking off a task on your iPhone while editing its note on your Mac merges both changes cleanly. And if two devices edit the *same* bullet's text offline, the newer HLC wins inline while the superseded text is saved in **Settings → Sync → Conflict copies**—so not a single word is ever silently lost.

---

## 5. Putting It to the Test on Apple M4

Following a great community discussion in [GitHub Discussion #34](https://github.com/wesleyel/flowie/discussions/34), we built a reproducible benchmark suite testing both synthetic stress trees and **100 MiB real-world Chinese & English Wikipedia Markdown outlines** (up to **740,141 nodes**, 20 cold-process `hyperfine` runs on an Apple M4 with 16 GB unified memory):

| Benchmark Workload | Scale | Cold Open (Median) | Collapse All | Expand All | Warm Frame / Zoom |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`super_outline` (GPUI Desktop)** | `247,001` nodes (`94.8 MB` SQLite) | `581.4 ms` | `12.1 ms` | `42.8 ms` | `5.2 ms` paint / `36.9 ms` zoom |
| **Public Wikimedia `wiki-zh.md`** | `100.0 MiB` (`740,141` nodes) | `1,207.0 ms` | `9.9 ms` | `66.8 ms` | `O(log N)` viewport |
| **Public Wikimedia `wiki-en.md`** | `100.0 MiB` (`643,088` nodes) | `1,084.7 ms` | `19.1 ms` | `67.8 ms` | `O(log N)` viewport |
| **Discussion #34 `维基语料.md`** | `96.5 MiB` (`270,337` nodes) | `677.7 ms` | `4.7 ms` | `29.1 ms` | `O(log N)` viewport |

Full P95 latencies, `CountingAllocator` live Rust heap figures, peak RSS numbers, and single-command reproduction instructions (`just bench-core`, `just bench-app`, `just bench-wiki`) are documented in [Performance & Benchmarks](/dev/performance/).

---

## Reusing the Building Blocks

Because none of these four core problems are unique to Flowie, we extracted them as standalone, zero-business-coupling Rust libraries on `crates.io` under **`MIT OR Apache-2.0`**:

- **[`scrollmap`](https://crates.io/crates/scrollmap)** — Integer milli-pixel Fenwick virtual list height map + optional GPUI overlay scrollbar.
- **[`mathglyph`](https://crates.io/crates/mathglyph)** — Pure-Rust vector KaTeX math layout and optional GPUI element.
- **[`treeloom`](https://crates.io/crates/treeloom)** — IO-free Hybrid Logical Clocks, cycle-safe movable-tree CRDT, and field-level LWW merge engine.
- **[`midrank`](https://crates.io/crates/midrank)** — Base-62 ASCII byte-ordered fractional indexing keys.

And because `flowie-core`, `flowie-editor`, and `gpui_web` compile cleanly to `wasm32-unknown-unknown`, the exact same Rust engine runs right inside the [interactive sandbox on our home page](/#sandbox) over browser OPFS storage—with zero server round-trips.
