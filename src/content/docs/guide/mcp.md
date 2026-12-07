---
title: AI Assistants (MCP)
description: Connect Claude Code, Claude Desktop, Cursor, or any MCP client to read and edit your Flowie outline live with single-step undo safety.
---

Flowie ships a built-in [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server (`flowie mcp`) over standard input/output (`stdio`). AI assistants talk directly to your running Flowie app over a local socket — **edits appear on screen in real time, every tool call is a single <kbd>⌘Z</kbd> undo step, and deleted bullets go safely to the Trash**.

## 1. Enable agent access in Flowie

Open **Settings → Agent** and choose an access level:

- **Off** — rejects all external MCP requests
- **Read only** *(default)* — allows searching and reading your outline without making edits
- **Read & write** — allows creating, updating, completing, moving, and deleting bullets

Optional settings in **Settings → Agent**:

- **Focus edited bullets**: Automatically navigates Flowie to show each edit as the assistant makes it.
- **Image folder**: Restricts `attach_image` to files inside one specific folder you choose — Flowie refuses to read any path outside it.

## 2. Register Flowie in your AI client

### Claude Code

```bash
claude mcp add flowie -- /Applications/Flowie.app/Contents/MacOS/Flowie mcp
```

### Claude Desktop / Cursor (`mcp.json`)

```json
{
  "mcpServers": {
    "flowie": {
      "command": "/Applications/Flowie.app/Contents/MacOS/Flowie",
      "args": ["mcp"]
    }
  }
}
```

For other platforms or custom builds, point `command` to your Flowie binary:

- **Linux**: `~/.local/bin/flowie` (or `./target/release/flowie`) with `["mcp"]`
- **Windows**: `C:\Path\To\Flowie.exe` with `["mcp"]`

If Flowie isn't already open when an MCP tool is called, `flowie mcp` launches it automatically. On Windows and Linux, you can enable **Keep running in system tray on close** under **Settings → General** so assistants stay connected even with the window closed.

## Available MCP tools

| Tool | Mode | Description |
|---|---|---|
| `current` | Read | Returns the zoomed page, active search filter, and focused or selected bullet(s) |
| `search` | Read | Queries bullets using Flowie's full [search syntax](/guide/cheatsheet/#search-operators) |
| `read` | Read | Reads one or more subtrees as Markdown annotated with short IDs (`[id:3f9a1c]`; accepts 4+ hex prefixes, `home`, `current`, `today`, or `YYYY-MM-DD`) |
| `starred` | Read | Lists starred pages and saved searches |
| `create` | Write | Inserts nested Markdown bullets (with to-dos, headings, quotes, notes, math, and tags) as one undo step |
| `journal` | Write | Appends Markdown bullets to today's or any `YYYY-MM-DD` journal page |
| `update` | Write | Updates a bullet's text, note, completion, collapsed state, or block kind |
| `complete` | Write | Marks a bullet completed or reopens it |
| `move` | Write | Moves one or more bullets under a parent or right after another bullet |
| `delete` | Write | Moves bullets to Flowie's 30-day Trash |
| `attach_image` | Write | Attaches an image from the authorized **Image folder** |
| `batch` | Write | Executes multiple `create` / `journal` / `update` / `complete` / `move` / `delete` ops atomically (all-or-nothing, single undo step, `$key` cross-references) |
| `open` | UI | Zooms Flowie's window into a specific bullet or journal day |

## Stability & deprecation guarantee

Tool names, required parameters, and response shapes remain backward-compatible within a major version. Any retired tool or parameter is marked **Deprecated** in both its tool schema and this guide before being removed in a subsequent minor release.
