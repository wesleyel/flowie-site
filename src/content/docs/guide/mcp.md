---
title: AI Assistants (MCP)
description: Connect Claude Code, Claude Desktop, Cursor, Gemini, or any local or remote MCP client over stdio or built-in Streamable HTTP / SSE with single-step undo safety.
---

Flowie ships a built-in [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server (`2025-11-25`, compatible with earlier revisions back to `2024-11-05`) supporting both standard input/output (`stdio`, `flowie mcp`) and built-in **HTTP transport** (Streamable HTTP at `/mcp` plus legacy HTTP+SSE at `/sse`). AI assistants talk directly to your running Flowie app — **edits appear on screen in real time, one <kbd>⌘Z</kbd> undoes all edits in a single write, and deleted bullets go safely to the Trash**.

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

Example configuration for an HTTP MCP client connecting to the Flowie server:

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
- **Development note**: The Rust source contains a separately tested, allowlisted outbound HTTP/SSE client transport. This is not an endpoint picker or a user-facing remote-client setup flow. The connection steps above configure an MCP client to call the Flowie server.

## Available MCP tools

Flowie exposes six built-in tools since 1.3.0. After upgrading, reconnect your client or refresh its tool list. Update any saved prompts that call the old tools.

| Tool | Mode | Description |
|---|---|---|
| `current` | Read | Get the open page, search filter, focus or selection, image folder status and custom instructions. |
| `read` | Read | Read a bullet or subtree by `id` or `ids`, run a [search](/guide/cheatsheet/#search-operators) with `query`, or list favorites with `starred: true`. Omit the selector to list the children of Home. |
| `read_image` | Read | Inspect up to five images already in the outline without setting an image folder. Use `include_source: true` to include SVG source alongside its preview. |
| `write` | Write | Submit up to 500 operations in `ops`. The whole batch succeeds or fails together. One Undo reverses the batch. |
| `attach_image` | Write | Add a PNG, JPEG, GIF, WebP or SVG from the image folder selected in Settings → Agent. |
| `open` | Window | Show an existing bullet in Flowie by `id`. To get a link without navigating, request the `url` field with `read`. |

### Updating saved prompts for 1.3.0

- Replace `search` with `read` using `{"query":"#work is:open"}`. Replace `starred` with `read` using `{"starred":true}`.
- By default, `read` returns JSON with a revision and rows of short IDs and text. You can use `home`, `current`, `today` or a date such as `2026-12-28` as an ID. Request `format: "outline"` to work with Outline MD.
- Replace `batch` and individual editing tools with `write`. Set each operation’s `op` to `create`, `patch`, `journal`, `update`, `complete`, `move` or `delete`. Pass the revision returned by `read` as `if_revision` to avoid overwriting intervening changes.

Minor releases may rename or remove tools. Check the changelog and refresh your client’s tool list when upgrading.
