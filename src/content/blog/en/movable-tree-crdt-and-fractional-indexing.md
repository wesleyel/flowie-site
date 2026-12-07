---
title: "Cycle-Free Movable-Tree Sync and Fractional Indexing: Eliminating Reorder Write Amplification and Offline Tree Cycles in Flowie"
description: "Flowie Architecture Series (Part 1 of 4): Visual outline walkthrough of 10,000-row reorder avalanches, offline move cycles, and trashed-folder traps—and how HLC, midrank, and treeloom solve them with Apple M4 benchmarks."
pubDate: 2026-12-07
lang: en
slugId: movable-tree-crdt-and-fractional-indexing
tags:
  - rust
  - crdt
  - data-structures
  - treeloom
  - midrank
---

> **Flowie Architecture Series (Part 1 of 4)**: This four-part series examines the core systems that keep [Flowie](/) responsive at hundreds of thousands of bullets while syncing reliably offline. Part 1 covers **cycle-free movable-tree synchronization and fractional indexing ([`treeloom`](https://crates.io/crates/treeloom) + [`midrank`](https://crates.io/crates/midrank))**; upcoming installments cover viewport-only GPUI rendering, `scrollmap` Fenwick height maps, and `mathglyph` native vector LaTeX.

---

## 1. The Problem: How Outliner Sync Breaks Performance and Loses Data

Syncing plain notes or flat cards only reconciles text fields. Every row in an outliner, by contrast, carries both **content attributes** (title, sub-note, checkbox state, block kind) and **tree coordinates** (parent pointer and sibling rank). Once a single outline grows to tens of thousands of bullets edited offline across Mac, iPhone, and iPad, integer order columns and naive Last-Write-Wins (LWW) sync trigger severe write amplification alongside silent data loss.

Let's look at each failure mode directly on an outline.

### 1. Reorder Avalanche: Prepending One Bullet Rewrites 10,000 Rows

The most common database schema stores sibling order in an integer column: `order = 0, 1, 2…`. At fifty rows, nobody notices. Once a `Reading Inbox` accumulates `10,000` sibling notes, capturing or dragging a single new idea to the top (left panel below) forces every existing bullet from `0..9999` to shift `+1`:

![Prepending One Bullet Above 10,000 Siblings: Integer Renumbering vs. midrank](/images/blog/01-reorder-avalanche-en.svg)

A tiny one-line edit explodes at two layers:

- **Local SQLite write amplification**: Updating 10,001 rows dirties megabytes of B-tree pages in a single keystroke or drag;
- **Outbound sync flood**: Every shifted row becomes a dirty record, queuing 10,001 sync envelopes for a single move.

### 2. Vanishing Subtrees: Mutual Offline Moves Form a Detached Loop

Tree moves introduce a far worse structural hazard. Suppose you are offline on a flight and drag `Project X` inside `Archive` on your Mac (`ProjectX.parent = Archive` at `t10`). Before your Mac reconnects, you pull out your offline iPhone and drag `Archive` inside `Project X` (`Archive.parent = ProjectX` at `t12`).

![Concurrent Offline Moves: How Naive Parent LWW Makes Entire Subtrees Vanish](/images/blog/02-cycle-vanish-en.svg)

Both local edits were completely valid trees on their respective devices. When both devices sync and keep each node's latest `parent` pointer, `Archive` points to `Project X` and `Project X` points back to `Archive`—forming a **detached memory loop** severed from `Home`. When the outliner renders downward from `Home`, neither folder is reachable: both folders and every nested child inside them **vanish from the screen**.

### 3. Two More Silent Traps: Out-of-Order Batches and Trashed Folders

Even without mutual moves, paged network pulls and folder deletions create two subtle data-loss traps:

![Two More Silent Data-Loss Traps: Out-of-Order Batches & Trashed Ancestors](/images/blog/03-orphan-and-tombstone-en.svg)

- **Child arrives before its parent (left)**: Incremental sync pulls changes in batches. When a newly created bullet lands in Batch #1 while its parent folder is still in transit in Batch #2, naive foreign-key checks either discard the bullet as an orphan or dump it onto `Home`, permanently flattening its indentation.
- **Deleted folder buries an offline note (right)**: On your Mac, you delete an old `Scratchpad` folder to Trash at `t5`. Meanwhile, on an offline iPhone that hasn't seen that deletion, you jot down `Client call notes` inside `Scratchpad` at `t8`. If visibility only checks whether an ancestor has `deleted_at`, `Scratchpad` remains hidden in Trash after sync—taking your brand-new `t8` notes down with it.

---

## 2. Known Approaches and Their Engineering Limits

Both sibling ordering and cycle-free tree CRDTs have established designs, each carrying specific tradeoffs.

### 1. From Integer Arrays and `f64` Midpoints to Fractional Strings

To turn `O(N)` renumbering into `O(1)` point updates, early systems placed floating-point numbers between neighbors (`0.5` between `0.0` and `1.0`). Under a number-line magnifying glass (Band 1 below), IEEE-754 `f64` hits a hard physical wall: it only has **53 bits of significand**. Prepending at the top of the same list 53 times in a row halves `(0.0, prev)` 53 times until `mid == 0.0`—collapsing distinct bullets onto the exact same coordinate.

![Zooming Into the Number Line: f64's 53-Step Cliff vs. midrank's Infinite Anti-Collision Ruler](/images/blog/04-ordering-ruler-en.svg)

**String fractional indexing** (popularized by Figma and `rocicorp/fractional-indexing`) replaces fixed-width floats with arbitrary-precision strings. Yet deterministic fractional indexing still fails under offline concurrency: when two offline devices both insert between `"a0"` and `"a1"`, both compute the **exact same midpoint `"a0V"`** (red tick in Band 3 above), colliding 100% of the time.

### 2. Kleppmann's Op-Log Movable-Tree CRDT vs. Snapshot Backends

For cycle-free tree moves, Martin Kleppmann et al.'s *A Highly-Available Move Operation for Replicated Trees* provides the classic solution: every replica maintains a totally ordered **operation log (Op-Log)** of `Move` events. Whenever an operation arrives with a timestamp older than recent local moves, the replica **undoes** later moves, **applies** the incoming move (skipping it if it would create a cycle), and **redoes** the undone suffix.

Op-log replay works cleanly when the backend is an event stream, because every device stores and exchanges the historical move log (or coordinates causal log truncation). Flowie, however, targets two record-snapshot backends—a lightweight self-hosted HTTP server and Apple's private CloudKit—where storage holds **only the latest snapshot per node guarded by an `ETag`**, with no unbounded server-side move log.

That constraint defines our engineering goal: **settle every cycle, orphan, and folder revival deterministically from constant-size node snapshots alone.**

---

## 3. How It Works: HLC, `midrank`, and State-Based Cycle Surgery

Flowie extracts ordering and tree synchronization into two zero-IO Rust crates: [`midrank`](https://crates.io/crates/midrank) and [`treeloom`](https://crates.io/crates/treeloom).

### 1. Dissecting One Outline Bullet: 16-Byte HLC and Per-Field Clocks

Offline devices cannot trust raw wall clocks (which drift and jump backward on NTP updates), nor can they sync whole rows as monolithic blobs (where checking a to-do on mobile overwrites a note edited on desktop).

`treeloom` splits each bullet into independent field registers stamped by a **16-byte Hybrid Logical Clock (`Hlc`)**:

![Exploded Anatomy of One Outline Bullet: Per-Field HLC Clocks Merge Concurrent Edits Cleanly](/images/blog/05-hlc-bullet-anatomy-en.svg)

- **Monotonic 16-byte total order**: `Hlc` packs `48-bit wall` (Unix ms), `16-bit counter`, and `64-bit actor` (replica ID) in big-endian byte order so raw byte comparison matches causal order identically. On every local write or remote receive, `wall` advances to `max(local, remote, now_ms)`; whenever `wall` ties or lags, `counter` increments by `+1`, with `actor` breaking exact ties deterministically.
- **Disjoint field merge (`Clocks<N>`)**: As illustrated above, checking the box on iPhone advances only `completed` (`t11`), while editing the sub-note on Mac advances only `note` (`t12`). During `merge()`, each field independently retains its highest-HLC value, combining the checked box and updated note onto the same bullet.

### 2. Inside `midrank`: Signed Integer Tape, Prefix Guard, and 14.5M Jitter Slots

Returning to Bands 2 and 3 of Figure 4, [`midrank`](https://github.com/wesleyel/flowie/blob/main/crates/midrank/src/lib.rs) encodes keys over the Base-62 alphabet `0-9A-Za-z` (whose ASCII byte order matches Rust `str::cmp` and SQLite `BINARY` indexes directly):

1. **Signed variable-length integer prefix (`a0`, `Zz`… )**: The first byte encodes sign and digit width—`a..z` for 2..27-character non-negative integers (`a0..az`, `b00..`), `Z..A` for negative integers (`Zz..Z0`, `Yzz..`), reserving `A000...` as an unreachable lower sentinel. Prepending or appending steps along integer ticks (`a0 → Zz → Zy…`), **keeping keys at just `7` bytes even after 1,000 consecutive prepends**.
2. **Base-62 fractional midpoint (`V`)**: Inserting between adjacent integers bisects fractional digits in Base-62 while forbidding trailing `'0'`s so every interval remains subdivisible.
3. **4-character non-zero jitter suffix (`3k9m`)**: Appending four random Base-62 digits (the last chosen from the 61 non-zero chars `1..=z`) opens $62^3 \times 61 = 14,539,336$ micro-slots inside a single gap, separating concurrent offline inserts cleanly.

**The Prefix Guard**: Appending random suffix digits has a subtle trap—if the deterministic midpoint happens to be a prefix of the right bound `b` (say `a = "a0"`, `b = "a0V5"`, base midpoint `"a0V"`), appending `"9k2m"` yields `"a0V9k2m" > "a0V5"`, violating sort order! Before adding jitter, `midrank::base_between` checks whether the base key is a prefix of `b` and steps leftward along `b`'s next digit (`"a0V2"`), guaranteeing `a < key < b` for every possible 4-character suffix.

### 3. Four-Step Cycle Surgery Without an Op-Log (`treeloom::undo_cycles`)

How does `treeloom` break `Archive ⇄ Project X` without a historical move log? Every time a bullet moves, Flowie records the **prior parent `from`** atomically inside the same HLC-stamped register: `Position { parent, rank, from }`.

![Cycle-Breaking Without an Op-Log: How undo_cycles Restores Acyclic Outlines in Four Steps](/images/blog/06-cycle-breaking-steps-en.svg)

Here is the core settlement loop from [`crates/treeloom/src/topology.rs`](https://github.com/wesleyel/flowie/blob/main/crates/treeloom/src/topology.rs):

```rust
pub fn undo_cycles<Id, M, S>(records: &M, root: Id) -> HashMap<Id, Id, S>
where
    Id: Copy + Eq + Ord + Hash,
    M: RecordMap<Id>,
    S: BuildHasher + Default,
{
    let mut moved: HashMap<Id, Id, S> = HashMap::default();
    let mut undone: HashMap<Id, u32, S> = HashMap::default();
    let mut ids = Vec::with_capacity(records.record_count());
    records.push_ids_excluding(root, &mut ids);
    ids.sort();
    while let Some(cycle) = find_cycle(records, &ids, &moved, root) {
        let latest = cycle
            .into_iter()
            .max_by_key(|c| (records.get_record(c).expect("cycle member exists").pos_at(), *c))
            .expect("cycle is non-empty");
        let times = undone.entry(latest).or_default();
        *times += 1;
        let from = records.get_record(&latest).expect("latest exists").moved_from();
        let back = *times == 1 && from != latest && (from == root || records.contains_record(&from));
        moved.insert(latest, if back { from } else { root });
    }
    moved
}
```

As shown across the four frames above:

1. **Detect the loop**: Walking parent links uncovers `Archive (@ t12) ⇄ Project X (@ t10)`.
2. **Snip the latest move**: Comparing `(pos_at, id)` selects `Archive (@ t12)` identically on every device, preserving `Project X → Archive (@ t10)`.
3. **Re-attach via `from`**: On its first undo, `Archive` follows its stored `from = Home` pointer back under `Home` (falling back to `Home`/`root` directly if a multi-node chain still cycles).
4. **Identical convergence**: Every replica settles on `Home → Archive → Project X` from the 169-byte snapshot alone, with zero extra network round-trips.

In the same pass, `view_parent` holds in-flight orphan children hidden until their parent batch lands (or surfaces them to `Home` if their parent is in the `purged` tombstone set), while `revivals` propagates `newest_below` bottom-up so `Client call notes (t8)` automatically revives `Scratchpad (del: t5)` (Figure 3).

---

## 4. Flowie's Engineering Adaptations

Turning these algorithms into a daily-driver outliner across desktop, mobile, and web required four concrete adaptations across [`treeloom`](https://github.com/wesleyel/flowie/tree/main/crates/treeloom), [`midrank`](https://github.com/wesleyel/flowie/tree/main/crates/midrank), and [`flowie-core`](https://github.com/wesleyel/flowie/blob/main/crates/flowie-core/src/tree/mod.rs):

![Two Final Safeguards: One-Way Derived Views & Zero-Loss Conflict Copies](/images/blog/07-derived-view-and-conflicts-en.svg)

### 1. Strict One-Way Projection Prevents Sync Ping-Pong Storms

A classic distributed bug occurs when Device A detects a cycle, writes the repaired parent pointer back into SQLite as a new edit with a fresh `Hlc`, and pushes it—colliding with Device B doing the same thing and sparking an infinite **sync ping-pong loop** (top-left of Figure 7).

Flowie enforces a strict one-way boundary:

- **`Records` layer (persistent SQLite)**: Stores merged `NodeRecord`s exactly as received; only real user edits mutate records and set `unsent` outbox bits.
- **`TopologyIndex` layer (read-only derived view)**: Cycle overrides (`moved`), waiting nodes (`hidden`), and folder revivals (`revived`) exist **solely in the derived in-memory projection, writing zero bytes back to disk**. Any two devices holding the same record set derive the exact same visible outline regardless of packet arrival order.

### 2. Three-Way `lost_reg` and Conflict Copies for Same-Field Edits

Per-field HLC merges disjoint edits cleanly, yet two offline devices can still edit the **same bullet's title text** (bottom of Figure 7: Mac changes `Ship RC1 on Friday` to `Ship RC2 Friday (with fix)` at `t15`, while iPhone changes it to `Delay release to Monday AM` at `t14`). Pure LWW would discard `t14` silently.

[`treeloom::Engine`](https://github.com/wesleyel/flowie/blob/main/crates/treeloom/src/engine.rs) retains the last server-acknowledged `(etag, base)` snapshot per record:

- Outbound pushes attach `base.etag` for conditional saves so stale clients pull before writing;
- `lost_reg(base, local, remote)` runs a three-way check: whenever both `local` and `remote` diverged after `base`, the higher-HLC text (`t15`) wins inline while the superseded text (`t14`) is automatically saved into **Settings → Sync → Conflict copies**, ready to inspect or copy back with one click.

### 3. Three Outliner-Specific Refinements in `midrank`

Compared with off-the-shelf fractional indexing libraries, `midrank` adds three refinements for heavy outliner workflows:

1. **Integer-decrement priority on prepend**: Prepending before a fractional top key decrements its integer prefix instead of stacking fractional digits, keeping inbox-capture keys short indefinitely;
2. **Built-in 4-char non-zero jitter** paired with deterministic `between_with(a, b, entropy)` for reproducible property testing;
3. **Balanced bulk bisection (`n_between(a, b, n)`)**: Pasting hundreds of Markdown bullets or importing OPML bisects bounded ranges recursively (`mid = n / 2`) so imported keys stay flat at `7–8` bytes.

### 4. One Zero-IO Engine Across Self-Hosted Docker and Apple CloudKit

Because `treeloom::Engine` performs zero direct network or disk IO, the exact same Rust state machine drives HTTP sync against `flowie-server` (desktop & WASM browser) and native Swift CloudKit record sync in the App Store Universal Purchase build.

---

## 5. Benchmarks Against Prior Techniques (Apple M4)

All benchmarks below were measured against `midrank` and `treeloom` compiled with `rustc 1.98.1 --release` on an **Apple M4 (10-core CPU, 16 GB unified memory, macOS)**, alongside full-app numbers from [Performance & Benchmarks](/dev/performance/):

### 1. Sibling Ordering: Prior Designs vs. `midrank`

| Workload | Prior Approach | `midrank` Measured | Improvement |
| :--- | :--- | :--- | :--- |
| **1,000 random inserts in 10,000 siblings** | Integer renumbering: **`5,168.2` rows rewritten/op** avg | **`1` row written/op** (**`4.55 µs/op`**, avg key **`7.69 B`**) | **`5,168×`** lower DB & sync write amplification |
| **1,000 consecutive top-of-list prepends** | `f64` midpoint collapses at **step 53**; naive fractional grows linearly | Integer-prefix step: **`1.22 µs/op`**, key stays **`7 B`** after 1,000 prepends | Eliminates 53-step cliff with logarithmic keys |
| **10,000 offline concurrent same-gap pairs** | Deterministic fractional index: **`10,000 / 10,000` (100%) collisions** | 4-char Base-62 jitter: **`0 / 10,000` collisions** ($6.88 \times 10^{-8}$ theoretical) | Eliminates offline same-gap key ties |
| **10,000-row bulk import (`n_between`)** | Row-by-row append or full-table renumber | **`15.27 ms`** total (avg **`7.60 B`**, max **`8 B`**) | Balanced 7–8 byte keys out of the box |

### 2. Movable-Tree Topology Settlement: Op-Log / Naive LWW vs. `treeloom`

Each topology benchmark below injects **50 concurrent mutual-move cycles, 50 waiting missing-parent children, and 50 soft-deleted folders containing newer offline children**:

| Workload | Prior Approach | `treeloom` Measured | Improvement |
| :--- | :--- | :--- | :--- |
| **Per-node sync payload after 10,000 moves** | Op-log accumulates 10,000 historical move events | Single `Position` register stays **`169 B`** JSON (`O(1)`) | Wire & storage size decoupled from move history |
| **10,000-node `TopologyIndex::rebuild`** | Naive LWW loses all 50 cyclic branches & buries 50 live notes | Median **`1.51 ms`** (`min 1.44 ms`), all 50 cycles & 50 revivals settled | Millisecond lossless convergence |
| **50,000-node `TopologyIndex::rebuild`** | — | Median **`10.42 ms`** (`min 8.71 ms`) | Real-time settlement on large outlines |
| **247,001-node `TopologyIndex::rebuild` / desktop `move_down`** | — | Full rebuild median **`113.05 ms`**; `super_outline` `move_down` engine **`18.1 ms`** | Cycle-free sync & responsive moves at 247k rows |

---

## Standalone Crates & Next in the Series

Both [`treeloom`](https://crates.io/crates/treeloom) and [`midrank`](https://crates.io/crates/midrank) are published on `crates.io` under **`MIT OR Apache-2.0`** with zero IO dependencies and full `wasm32-unknown-unknown` support—or try moving and indenting subtrees right now in the [interactive browser sandbox on the home page](/#sandbox).

In **Part 2**, we move up to the rendering pipeline to examine **how Flowie bypasses the browser DOM on GPUI to paint a 247,001-node expanded outline in `2.6–5.2 ms` per frame**.
