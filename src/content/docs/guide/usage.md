---
title: Using Flowie
description: Editing, navigation, cursor-aware inline markup, native LaTeX math, search filters, OPML/Markdown/.flowie import & export, Trash, and where local data lives.
---

**Settings** (<kbd>⌘,</kbd> or <kbd>Ctrl+,</kbd>) holds twelve built-in light, dark, and eye-care themes (plus custom JSON themes in `settings.json`), accent colors, fonts and sizes, editor width, language, sync, AI agent access, and customizable keyboard shortcuts. Click any shortcut to rebind it, or click `+` to add an alternate key or mouse side button.

In the [browser version](/guide/sync/#in-a-browser-preview), shortcuts reserved by the browser use conflict-free alternatives (for example <kbd>⌃⌘←</kbd> / <kbd>⌃⌘→</kbd> for history back and forward); the in-window menu bar and `/` slash menu always display your active bindings.

## Editing & navigation behavior

- **Quick Jump (<kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd>) & Command Palette (<kbd>⌘⇧K</kbd> / <kbd>Ctrl+Shift+K</kbd>)**: Press <kbd>⌘K</kbd> to fuzzy-jump to any bullet, starred page, or saved search (or type a new title to create a page on Home). Press <kbd>⌘⇧K</kbd> — or type `>` inside <kbd>⌘K</kbd> — to search and run any built-in or custom command with live toggle states and shortcut badges.
- **Outline sidebar (<kbd>⌘\</kbd> / <kbd>Ctrl+\</kbd>)**: Toggles a resizable sidebar showing **Starred** pages at the top and the **Outline** page tree below, keeping its own expand/collapse state without altering outline folding.
- **Resize outline text** with <kbd>⌘=</kbd>, <kbd>⌘-</kbd> and <kbd>⌘0</kbd> on macOS to enlarge, shrink or reset it. On Windows and Linux, use <kbd>Ctrl+=</kbd>, <kbd>Ctrl+-</kbd> and <kbd>Ctrl+0</kbd>, or click a bullet’s text and hold <kbd>Ctrl</kbd> while turning the mouse wheel over the outline. Bullets and checkboxes scale with the text. The sidebar and menus stay the same size. Find your current shortcuts under **Settings → Appearance → Outline size**.
- **History & scroll memory**: **Back** and **Forward** (<kbd>⌘⌥←</kbd> / <kbd>⌘⌥→</kbd>, or mouse side buttons) restore the exact viewport you were reading. If you scrolled away from the caret, typing brings the caret smoothly back into view. Zooming out one level (<kbd>⌘[</kbd>) keeps the bullet you just left visible in its parent.
- **Focus modes**:
  - **Typewriter mode (<kbd>⌘⌥T</kbd> / <kbd>Alt+Shift+T</kbd>)**: Keeps the line you are typing centered vertically while still allowing free wheel or trackpad scrolling.
  - **Reading mode (<kbd>⌘⌥R</kbd> / <kbd>Alt+Shift+R</kbd>)**: Locks text editing and structural changes so you can browse, fold, follow links, search, and check off to-dos without accidental edits.
- **Code blocks & multi-bullet selection**: Pasting a multi-line plain-text snippet into a code bullet keeps its indentation and blank lines inside that single code bullet (<kbd>Shift+Enter</kbd> adds a line; <kbd>Enter</kbd> splits). Press <kbd>Esc</kbd> to select whole bullets (<kbd>Shift+↑/↓</kbd> or drag across rows to extend) and indent, move, complete, copy, or delete them in one undo step.
- **Copy as plain text (<kbd>⌘⇧C</kbd> / <kbd>Ctrl+Shift+C</kbd>)**: Copies selected text or bullet subtrees with Markdown syntax and list `- ` prefixes stripped while preserving notes and nested indentation.
- **Reusable `/` templates & template manager**: Right-click any bullet or subtree (or open the **Outline** menu) and choose **Save as Template**, then type `/` anywhere to insert a fresh copy with automatic `{{date}}` (or `{{today}}`), `{{tomorrow}}`, `{{time}}`, `{{datetime}}`, and `{{weekday}}` expansion across bullets and notes. Open `/templates`, **Outline → Manage Templates…**, or click a row's `Template` badge to jump to template sources, assign custom display names and `/` trigger abbreviations (for example `/align`), or remove template status without trashing the bullet.
- **Global Quick Capture**: Press <kbd>⌘⇧Space</kbd> on macOS or <kbd>Ctrl+Shift+Space</kbd> on Windows and Linux (or run `flowie --capture`, use the system tray menu, or choose **File → Quick Capture…**) to open a Spotlight-style floating capture card over your active display without disturbing the main window. Supports rich `#tag`, `@mention`, and date pills, a multi-line note field, a to-do toggle (<kbd>⌘T</kbd> / <kbd>Ctrl+T</kbd>), destination switching across **Today's Journal**, **Home**, and **Starred** pages (<kbd>⌘L</kbd> / <kbd>Ctrl+L</kbd>), **Save** (<kbd>Enter</kbd>) vs. **Save & Open** (<kbd>⌘⇧Enter</kbd> / <kbd>Ctrl+Shift+Enter</kbd>), draft preservation across <kbd>Esc</kbd> or blur, and custom global hotkey recording in **Settings → Shortcuts**.

## Inline markup, links & native math

Flowie **shows symbols where the cursor is**: move into bold, colored text or inline code and its symbols appear in place, so you can see and delete exactly what is there; they tuck away when you leave. Web addresses take no room in the text. You see and change them in a slim row below.

- **Styles**: `**bold**` (or `__bold__`), `*italic*`, `~~strikethrough~~`, `` `inline code` ``, `==highlight==`, and semantic colors `{red}colored{/}` (`red`, `orange`, `yellow`, `green`, `blue`, `purple`, `gray`).
  - <kbd>Backspace</kbd> on a color symbol takes the color off.
  - A style starts only when text follows its symbol directly, so `a == b` stays as typed. To show a symbol itself, put a backslash before it, as in `\*`.
- **Links**: `[label](https://…)` (<kbd>⌘⌥K</kbd>), bare URLs, and links to bullets via `[[` (including Chinese IME `【【` / `【【】`). Addresses are also recognized right beside Chinese text.
  - On a line you aren't editing, a click opens the link. While editing, a click puts the cursor in its words, ready to type; one slim row below shows the address, with buttons to open, copy or remove the link, and disappears as you type.
  - Click the address in that row, or press <kbd>F2</kbd>, to change it. <kbd>⌘</kbd>-click (<kbd>Ctrl</kbd>-click on Windows / Linux) opens the link right away.
  - <kbd>⌥</kbd>-click / <kbd>Alt</kbd>-click selects a link to a bullet as a whole (<kbd>⌘C</kbd> copies the link, <kbd>⌘⇧C</kbd> copies the plain name).
  - `[[` links extract concise concept-stem labels (capped at 28 characters with `…` in read view) and update automatically when the target bullet is renamed, unless you gave them a name of your own.
- **Tags and mentions**: Edit a `#tag` or `@mention` like any text to change only that one. Press <kbd>F2</kbd>, or choose **Rename everywhere** from the right-click menu, to change every use in the outline; the row says how many, and one undo brings them back.
- **Dates**: While editing, click a date such as `2026-12-07` to open a month calendar; picking a day applies it at once. Overdue dates on open to-dos change color.
- **Right-click menus**: Right-click a link, tag, date, highlight, code, formula or image to see what you can do with it, such as copying it, removing the style, or replacing or saving an image.
- Page-footer **Backlinks** wrap rich formatting across up to 4 lines with a **Show more** / **Show less** toggle and hover previews.
- **Native LaTeX math**: Inline `$e^{i\pi}+1=0$` (<kbd>⌘⇧E</kbd>) and display `$$\int_0^1 x^2\,dx$$` (center or left alignment configurable in **Settings → Editor**).
  - Click a formula or move into it to edit its LaTeX right in the text. An inline result floats just below without pushing anything away; a display result stays under its source.
  - <kbd>Enter</kbd> starts a new line in the formula, <kbd>Tab</kbd> / <kbd>Shift+Tab</kbd> jumps between brackets and out of the formula, and <kbd>Esc</kbd> hides the result.
  - Mistakes are underlined in red, with the reason once you pause; unfinished formulas are laid out all the same. Currency values like `$5 and $6` remain plain text.

## Fonts and formula rendering

Desktop 1.3.1-rc.1 introduced these choices; they are also available in browser and Apple builds containing the feature. The preference changes the display only and stays on the device.

### Formula font

On desktop and Web, open **Settings → Editor → Formula font** and choose a typeface. The live preview shows the selection.

| Typeface | Availability |
|---|---|
| **KaTeX Classic** | Default |
| **STIX Two Math (Experimental)** | Bundled open font |
| **Cambria Math** | Native Windows only, when a compatible locally installed face is verified; not bundled or downloaded by Flowie |

Unsupported formulas or unavailable fonts fall back **as a whole** to KaTeX Classic without editing the LaTeX source or overwriting the saved preference.

On iPhone and iPad builds containing the feature, choose Classic or STIX under **Settings → Appearance → Formula Font**. Cambria is not offered on Apple platforms or the browser. Check your App Store version for availability.

### Interface, outline, heading and code fonts

In **Settings → Appearance**, desktop font pickers list installed and registered font families; Web lists registered bundled fonts only, not every font installed on the device. New code font choices verify equal advances and glyph coverage for printable ASCII. Other characters can have wider cells or use fallback fonts. Previously saved unverified code fonts are kept and labelled; you can reset them or choose a verified family.

iPhone and iPad use the native system text and code faces with curated heading choices rather than a list of all installed fonts.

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
