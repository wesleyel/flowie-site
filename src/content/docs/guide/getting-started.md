---
title: Getting Started & Tutorial
description: Learn Flowie's core keyboard workflow in five minutes and explore practical setups for projects, to-dos, and reading notes.
---

If you have not installed Flowie yet, see [Install & Update](/guide/installing/) for platform packages and a guide to choosing your update channel.

When you launch Flowie for the first time, it opens a built-in interactive tutorial outline. You can always bring back a fresh copy from **Help → Flowie Tutorial** (or try Flowie right now in the [Browser Preview](/app/)). The tutorial covers the essentials below and links back here for the full reference.

## Five-minute essentials

1. **Write and nest**: Press <kbd>Enter</kbd> to add a bullet, <kbd>Tab</kbd> to indent one level deeper, and <kbd>Shift+Tab</kbd> to outdent.
2. **Notes and soft breaks**: Press <kbd>⌥Enter</kbd> (<kbd>Alt+Enter</kbd> on Windows/Linux) to write a multi-line note under a bullet. Press <kbd>Shift+Enter</kbd> for a line break inside a bullet or note; pressing <kbd>Enter</kbd> on an empty last line of a note starts the next bullet.
3. **Every bullet is a page**: Click any bullet's dot — or press <kbd>⌘]</kbd> (<kbd>Ctrl+]</kbd>) — to zoom in and focus on that branch alone. Press <kbd>⌘[</kbd> (<kbd>Ctrl+[</kbd>) or click the breadcrumb path at the top to zoom back out.
4. **Fold and scan**: Press <kbd>⌘↑</kbd> / <kbd>⌘↓</kbd> to collapse or expand a bullet, or <kbd>⌃1</kbd>–<kbd>⌃3</kbd> (<kbd>Alt+1</kbd>–<kbd>Alt+3</kbd>) to fold the entire page to 1–3 levels.
5. **Jump and run commands**:
   - <kbd>⌘K</kbd> (<kbd>Ctrl+K</kbd>): **Go to…** — jump to any page or saved search, or type a new title to create a page on Home.
   - <kbd>⌘⇧K</kbd> (<kbd>Ctrl+Shift+K</kbd>, or `>` inside <kbd>⌘K</kbd>): **Command Palette** — search and run every command in Flowie.
   - <kbd>/</kbd> (or `、` in a Chinese input method): **Slash menu** — switch block types, insert templates, colors, math, live queries, links, mirrors, or images.
6. **Local and undoable**: Everything saves automatically to a local SQLite database on your device. Undo any edit — including bulk operations and AI edits — with <kbd>⌘Z</kbd>.

## Three everyday workflows

### 1. Project hub on one page

Keep tasks, meeting notes, and open questions under one zoomed page instead of scattering them across folders:

```markdown
- Project: Website redesign
  Goal: ship the new documentation site by Friday.
  - ## Tasks
    - [x] Pick typography and color tokens #design
    - [ ] Migrate user guides @sam 2026-12-10
      - [ ] Keyboard shortcut cheat sheet
      - [ ] Self-hosted Docker guide
  - ## Meeting notes
    - 2026-12-07 weekly sync
      - Link directly to [[Migrate user guides]] so progress stays connected
      - ==Freeze copy by Wednesday==
  - ## Open questions
    - Redirect legacy .html URLs at the CDN edge? #to-discuss
```

### 2. Unified to-do list with saved searches & live queries

Write to-dos naturally inside project pages or daily journals (<kbd>⌘⇧T</kbd>), then gather them anywhere:

- Run `is:todo is:open` in Search (<kbd>⌘F</kbd>) and click **Save** in the search header — saved searches appear right inside <kbd>⌘K</kbd>.
- Or embed a live dynamic list directly inside any bullet by typing `/query`:
  ```text
  {{query is:todo is:open}}
  ```
  You can click the query chip to adjust its filter, check off to-dos directly inside the results card, jump to their source bullet, or page through long lists inline with **‹ Prev** / **Next ›** (over 20 matches) and **Show all matches →**. Overdue ISO dates (`YYYY-MM-DD`) on open to-dos highlight automatically.

### 3. Reusable templates, links & live mirrors

Capture chapters, meeting notes, or daily reviews as bullets, and reuse or connect them without duplicating maintenance:

- **Templates (`/`)**: Right-click any bullet or subtree and choose **Save as Template**, then type `/` anywhere to insert a fresh copy with automatic `{{date}}`, `{{time}}`, `{{datetime}}`, `{{tomorrow}}`, and `{{weekday}}` expansion. Open `/templates` (or **Outline → Manage Templates…**) to jump to template sources, assign custom display names and `/abbreviations` (such as `/standup`), or filter them with `is:template`.
- **Internal links (`[[`)**: Type `[[` to link to another bullet or page. Linked pages display wrapped **Backlinks** at the bottom, and clicking a link to a leaf bullet highlights it in its parent context.
- **Mirrors (`/mirror`)**: Place the exact same bullet or subtree in both your reading notes and your active project page — editing one updates both instantaneously.
- **Global Quick Capture**: Press <kbd>⌘⇧Space</kbd> (<kbd>Ctrl+Shift+Space</kbd> on Windows/Linux) from any app on desktop to jot a bullet, to-do, or multi-line note straight into Today's Journal, Home, or any starred page without leaving what you're doing.

## Next steps

- Browse [Using Flowie](/guide/usage/) for full details on editing, import/export, and where local files live.
- Keep the [Shortcuts & Syntax Cheat Sheet](/guide/cheatsheet/) handy while building muscle memory.
- Set up [Sync & Self-Hosting](/guide/sync/) or connect an assistant via [MCP](/guide/mcp/).
