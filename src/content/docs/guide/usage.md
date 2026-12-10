---
title: Using Flowie
description: Editing, navigation, cursor-aware inline markup, native LaTeX math, search filters, OPML/Markdown/.flowie import & export, Trash, and where local data lives.
---

**Settings** (<kbd>⌘,</kbd> or <kbd>Ctrl+,</kbd>) holds twelve built-in light, dark, and eye-care themes (plus custom JSON themes in `settings.json`), accent colors, fonts and sizes, editor width, language, sync, AI agent access, and customizable keyboard shortcuts. Click any shortcut to rebind it, or click `+` to add an alternate key or mouse side button.

In the [browser version](/guide/sync/#in-a-browser-preview), shortcuts reserved by the browser use conflict-free alternatives (for example <kbd>⌃⌘←</kbd> / <kbd>⌃⌘→</kbd> for history back and forward); the in-window menu bar and `/` slash menu always display your active bindings.

## Editing & navigation behavior

- **Quick Jump (<kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd>) & Command Palette (<kbd>⌘⇧K</kbd> / <kbd>Ctrl+Shift+K</kbd>)**: Press <kbd>⌘K</kbd> to fuzzy-jump to any bullet, starred page, or saved search (or type a new title to create a page on Home). Press <kbd>⌘⇧K</kbd> — or type `>` inside <kbd>⌘K</kbd> — to search and run any built-in or custom command with live toggle states and shortcut badges.
- **Outline sidebar (<kbd>⌘\</kbd> / <kbd>Ctrl+\</kbd>)**: Toggles a resizable sidebar showing **Starred** pages at the top and the **Outline** page tree below, keeping its own expand/collapse state without altering outline folding.
- **History & scroll memory**: **Back** and **Forward** (<kbd>⌘⌥←</kbd> / <kbd>⌘⌥→</kbd>, or mouse side buttons) restore the exact viewport you were reading. If you scrolled away from the caret, typing brings the caret smoothly back into view. Zooming out one level (<kbd>⌘[</kbd>) keeps the bullet you just left visible in its parent.
- **Focus modes**:
  - **Typewriter mode (<kbd>⌘⌥T</kbd> / <kbd>Alt+Shift+T</kbd>)**: Keeps the line you are typing centered vertically while still allowing free wheel or trackpad scrolling.
  - **Reading mode (<kbd>⌘⌥R</kbd> / <kbd>Alt+Shift+R</kbd>)**: Locks text editing and structural changes so you can browse, fold, follow links, search, and check off to-dos without accidental edits.
- **Code blocks & multi-bullet selection**: Pasting a multi-line plain-text snippet into a code bullet keeps its indentation and blank lines inside that single code bullet (<kbd>Shift+Enter</kbd> adds a line; <kbd>Enter</kbd> splits). Press <kbd>Esc</kbd> to select whole bullets (<kbd>Shift+↑/↓</kbd> or drag across rows to extend) and indent, move, complete, copy, or delete them in one undo step.
- **Copy as plain text (<kbd>⌘⇧C</kbd> / <kbd>Ctrl+Shift+C</kbd>)**: Copies selected text or bullet subtrees with Markdown syntax and list `- ` prefixes stripped while preserving notes and nested indentation.
- **Reusable `/` templates & template manager**: Right-click any bullet or subtree (or open the **Outline** menu) and choose **Save as Template**, then type `/` anywhere to insert a fresh copy with automatic `{{date}}` (or `{{today}}`), `{{tomorrow}}`, `{{time}}`, `{{datetime}}`, and `{{weekday}}` expansion across bullets and notes. Open `/templates`, **Outline → Manage Templates…**, or click a row's `Template` badge to jump to template sources, assign custom display names and `/` trigger abbreviations (for example `/align`), or remove template status without trashing the bullet.
- **Global Quick Capture**: Press <kbd>⌘⇧Space</kbd> on macOS or <kbd>Ctrl+Shift+Space</kbd> on Windows and Linux (or run `flowie --capture`, use the system tray menu, or choose **File → Quick Capture…**) to open a Spotlight-style floating capture card over your active display without disturbing the main window. Supports rich `#tag`, `@mention`, and date pills, a multi-line note field, a to-do toggle (<kbd>⌘T</kbd> / <kbd>Ctrl+T</kbd>), destination switching across **Today's Journal**, **Home**, and **Starred** pages (<kbd>⌘L</kbd> / <kbd>Ctrl+L</kbd>), **Save** (<kbd>Enter</kbd>) vs. **Save & Open** (<kbd>⌘⇧Enter</kbd> / <kbd>Ctrl+Shift+Enter</kbd>), draft preservation across <kbd>Esc</kbd> or blur, and custom global hotkey recording in **Settings → Shortcuts**.

## Inline markup, capsules & native math

Flowie keeps raw Markdown syntax folded away while you write — delimiter characters and external URLs expand **only when the cursor or selection touches them**, avoiding line-wrap jumps. Bullet links (`flowie:ID`) always stay folded as clean page pills.

- **Styles**: `**bold**`, `*italic*`, `~~strikethrough~~`, `` `inline code` ``, `==highlight==`, and semantic colors `{red}colored{/}` (`red`, `orange`, `yellow`, `green`, `blue`, `purple`, `gray`).
- **Links, capsules & backlinks**: `[label](https://…)` (<kbd>⌘⌥K</kbd>), bare URLs, internal links via `[[` (including Chinese IME `【【` / `【【】`), `#tags`, `@mentions`, and clickable ISO dates like `2026-12-07` (overdue dates on open to-dos highlight automatically).
  - Internal `[[` links extract concise concept-stem labels (cap visually at 28 characters with `…` in read view while keeping the full title) and automatically update unaliased labels when the target bullet is renamed.
  - A click on a capsule opens the link or searches the `#tag`, `@mention`, or date, the same whether or not you're editing that line; a `#tag`, date, or link the caret is touching (one you're typing, or showing its source) stays editable. <kbd>⌥</kbd>-click / <kbd>Alt</kbd>-click selects an internal link as a whole instead (<kbd>⌘C</kbd> copies the link, <kbd>⌘⇧C</kbd> copies the plain display name, <kbd>Backspace</kbd>/<kbd>Delete</kbd> selects first then removes); hover shows its preview card while editing too.
  - **Capsule panel**: right-click any capsule (links, `#tags`, `@mentions`, dates, inline code) or press <kbd>F2</kbd> with the caret on it. <kbd>⌥</kbd>/<kbd>Alt</kbd>-double-click, or <kbd>Enter</kbd>/<kbd>⌘⌥K</kbd> on a selected link, also opens it.
    - **Links**: edit the display text and the address; a page link can reset to the page title.
    - **Dates and code**: pick a date on a month calendar, or edit inline code.
    - **Tags**: editing a `#tag` or `@mention` renames it everywhere in the outline, as one undo step.
    - **Actions**: copy, unlink, and unwrap sit below; <kbd>Enter</kbd> applies, <kbd>Esc</kbd> cancels.
    - **Images**: right-click an image to edit its caption, replace it, copy it, or save it as a file.
  - Page-footer **Backlinks** wrap rich formatting across up to 4 lines with a **Show more** / **Show less** toggle and hover previews.
- **Native LaTeX math**: Inline `$e^{i\pi}+1=0$` (<kbd>⌘⇧E</kbd>) and display `$$\int_0^1 x^2\,dx$$` (center or left alignment configurable in **Settings → Editor**). While editing a formula, Flowie shows a live rendered preview strip below the line; when the caret leaves a formula with a typo or missing brace, it renders in place with only the broken fragment in red instead of collapsing to raw source. Currency values like `$5 and $6` remain plain text.

## Search, saved searches & inline queries

Press <kbd>⌘F</kbd> (<kbd>Ctrl+F</kbd>) to filter the current page or entire outline. Combine multiple terms freely:

- Words and `"exact phrases"`, `-exclude`
- `#tag`, `@person`
- Block & state filters: `is:todo`, `is:open`, `is:done`, `is:heading`, `is:quote`, `is:code`, `is:template`, `has:note`, `is:new`
- Time & date filters: `changed:7d` (`m` / `h` / `d` / `w`), `date:2026-12`, `date:today`, `before:2026-12-31`, `after:today`

Click the chevron beside any search hit or backlink to inspect its nested children inline without leaving the view. Save frequent searches from the search bar header to access them in <kbd>⌘K</kbd>, or embed live results inside any bullet with `{{query …}}` (via `/query`). Embedded queries with more than 20 matches display the total count and in-place **‹ Prev** / **Next ›** pagination controls alongside **Show all matches →**.

## Import, export, `.flowie` packages & Trash

- **Export**: From **File → Export…** (or a bullet's context menu), export the current page or selected bullets as **Markdown**, **OPML 2.0**, **plain text**, or a **`.flowie` package**. Flowie's OPML includes a `flowie` namespace that preserves bullet IDs, internal links, and mirrors across round-trips.
- **Import & merge**: Import OPML, Markdown, and text files via **File → Import…** (compatible with Workflowy, Dynalist, Logseq, and 幕布 exports). Opening a `.flowie` share package lets you preview the tree and either **Import a Copy** or **Update** an earlier import via three-way merge (search `is:new` to review newly arrived bullets).
- **Trash**: Deleted bullets stay in **File → Trash** (**Settings → Recently Deleted** on iPhone and iPad) for **30 days** before permanent removal.

## Where data lives

| Build | Local outline & settings location |
|---|---|
| **macOS** (GitHub release `.dmg`, Homebrew, or source) | `~/Library/Application Support/Flowie/` (`flowie.sqlite`, `images/`, `settings.json`) |
| **Mac App Store / TestFlight** | `~/Library/Containers/flowie.spokey.cn/Data/Library/Application Support/Flowie/` |
| **Windows** | `%LOCALAPPDATA%\Flowie\` (`flowie.sqlite`, `images/`, `settings.json`) |
| **Linux** | `$XDG_DATA_HOME/flowie/` or `~/.local/share/flowie/` |
| **Browser** | Site Origin Private File System (OPFS) under `flowie/` (`flowie.sqlite`, `images/`), plus `localStorage` (`flowie.config`) |

Set `FLOWIE_DB=/path/to/file.sqlite` to launch Flowie against a specific database file. On desktop, the `flowie` CLI also accepts `--help`, `--version`, `--capture` (to summon Quick Capture), and `mcp` (to start the stdio MCP server). Database schema upgrades automatically create a timestamped backup before migrating. To migrate a non-sandboxed macOS outline into the Mac App Store edition, quit Flowie and copy `flowie.sqlite`, `images/`, and `settings.json` into the container path above.
