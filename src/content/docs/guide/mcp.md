---
title: AI Assistants (MCP)
description: Connect Claude Code, Claude Desktop, Cursor, Gemini, or any local or remote MCP client over stdio or built-in Streamable HTTP / SSE with single-step undo safety.
---

Flowie ships a built-in [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server (`2025-11-25`, compatible with earlier revisions back to `2024-11-05`) supporting both standard input/output (`stdio`, `flowie mcp`) and built-in **HTTP transport** (Streamable HTTP at `/mcp` plus legacy HTTP+SSE at `/sse`). AI assistants talk directly to your running Flowie app — **edits appear on screen in real time, every tool call is a single <kbd>⌘Z</kbd> undo step, and deleted bullets go safely to the Trash**.

## 1. Enable agent access in Flowie

Open **Settings → Agent** and choose an access level:

- **Off** — rejects all external MCP requests (and stops the HTTP server if enabled)
- **Read only** *(default)* — allows searching, reading outlines, and inspecting images without making edits
- **Read & write** — allows creating, patching, updating, completing, moving, attaching images, and deleting bullets

Optional settings in **Settings → Agent**:

- **Focus edited bullets**: Automatically navigates Flowie to show each edit as the assistant makes it.
- **Image folder**: Restricts `attach_image` to files inside one specific folder you choose — Flowie refuses to read any path outside it. (`read_image` reads images already inside your outline and does not require an image folder.)
- **Custom instructions**: Plain-text rules (up to 4,000 characters) appended to Flowie's built-in MCP instructions and returned by `current`.

## 2. Connect via stdio (local desktop clients)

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

## 3. Connect via built-in HTTP / SSE (no bridge script needed)

Open **Settings → Agent → HTTP transport** and turn on **Enable HTTP server**. Flowie automatically generates a 256-bit Bearer token and exposes:

- **Streamable HTTP (`2025-11-25` / `2025-06-18` / `2025-03-26`)**: `http://127.0.0.1:38123/mcp` (`POST`, `GET` SSE with `Last-Event-ID` resume, and `DELETE` session cleanup)
- **Legacy HTTP+SSE (`2024-11-05`)**: `http://127.0.0.1:38123/sse` (discovers `/messages?sessionId=…`)

Example remote or HTTP client configuration:

```json
{
  "mcpServers": {
    "flowie": {
      "url": "http://127.0.0.1:38123/mcp",
      "headers": {
        "Authorization": "Bearer <your-token-from-settings>"
      }
    }
  }
}
```

### Security defaults & limits

- **Loopback by default**: Flowie binds `127.0.0.1` only unless you explicitly turn on **Allow remote connections** (which binds `0.0.0.0` for LAN or tunnel exposure, such as Cloudflare Tunnel, and refuses to start without a non-empty Bearer token).
- **Constant-time Bearer token check**: Tokens are compared in constant time, never logged, and can be rotated anytime via **Regenerate**.
- **Origin & DNS-rebinding protection**: Foreign `Origin` headers outside loopback (or `agent_http.allowed_origins` in `settings.json`) are rejected with `403 Forbidden`. In loopback mode, non-loopback `Host` headers are also rejected with `403`.
- **Resource bounds & clean shutdown**: Requests are capped at `10 MiB`, concurrent requests at `64`, concurrent SSE streams at `16`, and idle SSE streams close after `5 minutes`. Disabling HTTP or quitting Flowie closes all SSE streams and clears every session.
- **Remote client SSRF protection**: When connecting Flowie to remote HTTP/SSE MCP servers (`agent_remote_servers`), Flowie only connects to `http(s)` endpoints explicitly enabled by the user, disables automatic HTTP redirects, and rejects cross-origin SSE endpoint redirects.

## Available MCP tools

| Tool | Mode | Description |
|---|---|---|
| `current` | Read | Returns the zoomed page, active search filter, focused or selected bullet(s), image folder status, and custom instructions |
| `search` | Read | Queries bullets using Flowie's full [search syntax](/guide/cheatsheet/#search-operators) |
| `read` | Read | Reads one or more subtrees as Markdown annotated with short IDs (`[id:3f9a1c]`; accepts 4+ hex prefixes, `home`, `current`, `today`, or `YYYY-MM-DD`; `format: "outline"` for lossless round-trips) |
| `read_image` | Read | Inspects up to 5 images already stored in your outline (raster images downscaled and SVG diagrams rasterized to PNG within `max_edge`, optional `include_source: true` for SVG XML) |
| `starred` | Read | Lists starred pages and saved searches |
| `create` | Write | Inserts nested Outline MD bullets (with to-dos, headings, quotes, notes, math, tags, mirrors, stars, folds, and `[at:…]` / `[after:…]` anchors) as one undo step |
| `patch` | Write | Applies many targeted Outline MD edits (text, notes, find/replace, flags, moves, deletes, mirrors) atomically in one undo step |
| `journal` | Write | Appends Markdown bullets to today's or any `YYYY-MM-DD` journal page |
| `update` | Write | Updates a bullet's text, note, completion, collapsed state, or block kind |
| `complete` | Write | Marks a bullet completed or reopens it |
| `move` | Write | Moves one or more bullets under a parent or right after another bullet |
| `delete` | Write | Moves bullets to Flowie's 30-day Trash |
| `attach_image` | Write | Attaches an image from the authorized **Image folder** |
| `batch` | Write | Executes multiple `create` / `patch` / `journal` / `update` / `complete` / `move` / `delete` ops atomically (all-or-nothing, single undo step, `$key` cross-references) |
| `open` | UI | Zooms Flowie's window into a specific bullet or journal day |

## Stability & deprecation guarantee

Tool names, required parameters, and response shapes remain backward-compatible within a major version. Any retired tool or parameter is marked **Deprecated** in both its tool schema and this guide before being removed in a subsequent minor release.
