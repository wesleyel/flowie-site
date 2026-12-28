---
title: Shortcuts & Syntax Cheat Sheet
description: One-page reference for Flowie keyboard shortcuts (macOS, Windows, Linux, iPad), slash commands, inline formatting, templates, and search operators.
---

All default bindings follow symmetric pairs so muscle memory transfers cleanly across macOS, Windows, Linux, and iPad hardware keyboards. Rebind any action or add mouse side buttons in **Settings → Shortcuts** (<kbd>⌘,</kbd>).

## Keyboard shortcuts

### Outlining & structure

| Action | macOS / iPad | Windows & Linux |
|---|---|---|
| New bullet (splits at caret) | <kbd>Enter</kbd> | <kbd>Enter</kbd> |
| Line break inside bullet or note | <kbd>Shift+Enter</kbd> | <kbd>Shift+Enter</kbd> |
| Edit or leave note | <kbd>⌥Enter</kbd> | <kbd>Alt+Enter</kbd> |
| Complete / check to-do | <kbd>⌘Enter</kbd> | <kbd>Ctrl+Enter</kbd> |
| Indent / outdent | <kbd>Tab</kbd> / <kbd>Shift+Tab</kbd> | <kbd>Tab</kbd> / <kbd>Shift+Tab</kbd> |
| Move bullet up / down | <kbd>⌘⇧↑</kbd> / <kbd>⌘⇧↓</kbd> | <kbd>Ctrl+Shift+↑</kbd> / <kbd>Ctrl+Shift+↓</kbd> |
| Collapse / expand bullet | <kbd>⌘↑</kbd> / <kbd>⌘↓</kbd> | <kbd>Ctrl+↑</kbd> / <kbd>Ctrl+↓</kbd> |
| Show 1–3 levels / expand all | <kbd>⌃1</kbd>–<kbd>3</kbd> / <kbd>⌃0</kbd> | <kbd>Alt+1</kbd>–<kbd>3</kbd> / <kbd>Alt+0</kbd> |
| Duplicate subtree | <kbd>⌘D</kbd> | <kbd>Ctrl+D</kbd> |
| Move to another page… | <kbd>⌘⇧M</kbd> | <kbd>Ctrl+Shift+M</kbd> |
| Delete bullet (to Trash) | <kbd>⌘⇧⌫</kbd> | <kbd>Ctrl+Shift+Backspace</kbd> |
| Select whole bullets | <kbd>Esc</kbd> (then <kbd>Shift+↑/↓</kbd>) | <kbd>Esc</kbd> (then <kbd>Shift+↑/↓</kbd>) |
| Undo / redo | <kbd>⌘Z</kbd> / <kbd>⌘⇧Z</kbd> | <kbd>Ctrl+Z</kbd> / <kbd>Ctrl+Shift+Z</kbd> |

### Navigation & focus

| Action | macOS / iPad | Windows & Linux |
|---|---|---|
| Go to page or saved search… | <kbd>⌘K</kbd> | <kbd>Ctrl+K</kbd> |
| Command Palette | <kbd>⌘⇧K</kbd> (or `>` in <kbd>⌘K</kbd>) | <kbd>Ctrl+Shift+K</kbd> (or `>` in <kbd>Ctrl+K</kbd>) |
| Zoom into bullet / out to parent | <kbd>⌘]</kbd> / <kbd>⌘[</kbd> | <kbd>Ctrl+]</kbd> / <kbd>Ctrl+[</kbd> |
| Increase / decrease / reset outline text size (desktop) | <kbd>⌘=</kbd> / <kbd>⌘-</kbd> / <kbd>⌘0</kbd> | <kbd>Ctrl+=</kbd> / <kbd>Ctrl+-</kbd> / <kbd>Ctrl+0</kbd> |
| Resize text over the active outline (desktop) | — | Hold <kbd>Ctrl</kbd> and turn the mouse wheel |
| Back / forward in history | <kbd>⌘⌥←</kbd> / <kbd>⌘⌥→</kbd> | <kbd>Alt+←</kbd> / <kbd>Alt+→</kbd> |
| Today's Journal / Go Home | <kbd>⌘⇧T</kbd> / <kbd>⌘⇧H</kbd> | <kbd>Ctrl+Shift+T</kbd> / <kbd>Ctrl+Shift+H</kbd> |
| Toggle outline sidebar | <kbd>⌘\</kbd> | <kbd>Ctrl+\</kbd> |
| Reading mode / Typewriter mode | <kbd>⌘⌥R</kbd> / <kbd>⌘⌥T</kbd> | <kbd>Alt+Shift+R</kbd> / <kbd>Alt+Shift+T</kbd> |
| Search / next / previous match | <kbd>⌘F</kbd>, <kbd>⌘G</kbd> / <kbd>⌘⇧G</kbd> | <kbd>Ctrl+F</kbd>, <kbd>Ctrl+G</kbd> / <kbd>Ctrl+Shift+G</kbd> |
| Global Quick Capture (desktop) | <kbd>⌘⇧Space</kbd> | <kbd>Ctrl+Shift+Space</kbd> |
| Manage Templates… | `/templates` | `/templates` |
| Settings | <kbd>⌘,</kbd> | <kbd>Ctrl+,</kbd> |

### Formatting & clipboard

| Action | macOS / iPad | Windows & Linux |
|---|---|---|
| Bold / italic | <kbd>⌘B</kbd> / <kbd>⌘I</kbd> | <kbd>Ctrl+B</kbd> / <kbd>Ctrl+I</kbd> |
| Inline code / inline math | <kbd>⌘E</kbd> / <kbd>⌘⇧E</kbd> | <kbd>Ctrl+E</kbd> / <kbd>Ctrl+Shift+E</kbd> |
| External link / change an address or date, rename everywhere | <kbd>⌘⌥K</kbd> / <kbd>F2</kbd> | <kbd>Alt+K</kbd> / <kbd>F2</kbd> |
| Open a link while editing | <kbd>⌘</kbd>-click | <kbd>Ctrl</kbd>-click |
| Copy / Copy as plain text | <kbd>⌘C</kbd> / <kbd>⌘⇧C</kbd> | <kbd>Ctrl+C</kbd> / <kbd>Ctrl+Shift+C</kbd> |
| Slash menu / link / tag / mention | `/`, `[[`, `#`, `@` | `/`, `[[`, `#`, `@` |

Inside **Quick Capture**, press <kbd>⌘T</kbd> / <kbd>Ctrl+T</kbd> to toggle to-do, <kbd>⌘L</kbd> / <kbd>Ctrl+L</kbd> to switch destination, <kbd>Enter</kbd> to save, and <kbd>⌘⇧Enter</kbd> / <kbd>Ctrl+Shift+Enter</kbd> to save and open.

## Inline markup & blocks

| Syntax | Result |
|---|---|
| `**bold**` / `__bold__`, `*italic*`, `~~strike~~` | **Bold**, *italic*, ~~strikethrough~~ |
| `` `code` ``, `==highlight==` | `Inline code`, highlighted span |
| `{red}text{/}` | Semantic text color (`red`, `orange`, `yellow`, `green`, `blue`, `purple`, `gray`) |
| `$E = mc^2$` | Inline LaTeX math (RaTeX native rendering) |
| `$$\int_0^\infty e^{-x}dx = 1$$` | Display LaTeX math |
| `[[` | Internal link to any bullet/page (with backlinks) |
| `[title](https://…)` | External link (the URL stays out of the text; press <kbd>F2</kbd> to change it) |
| `#tag`, `@name`, `2026-12-07` | Click to search, or edit like any text; past dates on open to-dos highlight |
| `{{query is:todo is:open}}` | Live embedded search results (insert via `/query`; paginates inline above 20 hits) |

### Templates & placeholders

Mark any bullet or subtree via **Save as Template**, then insert via `/` (or a custom `/abbreviation`). Manage names, abbreviations, and source links in `/templates` (**Outline → Manage Templates…**). Placeholders expand automatically across bullets and notes:

- `{{date}}` or `{{today}}` → `YYYY-MM-DD`
- `{{tomorrow}}` → tomorrow's `YYYY-MM-DD`
- `{{time}}` → `HH:MM`
- `{{datetime}}` → `YYYY-MM-DD HH:MM`
- `{{weekday}}` → localized weekday name

## Search operators

| Operator | Matches |
|---|---|
| `word1 word2` | Bullets containing all words (case-insensitive) |
| `"exact phrase"` | Exact contiguous phrase |
| `-term` | Excludes bullets matching `term` |
| `#tag` / `@person` | Specific tag or mention |
| `is:todo` / `is:open` / `is:done` | To-do items / unfinished items / completed items |
| `is:heading` / `is:quote` / `is:code` | Specific block kinds |
| `is:template` | Bullets saved as reusable templates (`-is:template` excludes them) |
| `has:note` | Bullets with a non-empty note |
| `is:new` | Unread bullets from an imported `.flowie` package |
| `changed:7d` | Modified within `Nm`, `Nh`, `Nd`, or `Nw` |
| `date:today` / `date:2026-12` | Bullets mentioning today or a `YYYY` / `YYYY-MM` / `YYYY-MM-DD` prefix |
| `before:2026-12-31` / `after:today` | Bullets with ISO dates before or after the target date |
