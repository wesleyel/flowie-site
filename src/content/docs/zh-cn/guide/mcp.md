---
title: 连接 AI 助手 (MCP)
description: 通过内置 MCP 服务（stdio 与 Streamable HTTP / SSE）将 Claude Code、Claude Desktop、Cursor 或远程 AI 助手接入正在运行的 Flowie，实时读写大纲并享受单步撤销保障。
---

Flowie 内置 [Model Context Protocol (MCP)](https://modelcontextprotocol.io) 服务端（支持 `2025-11-25` 并向后兼容至 `2024-11-05`），同时提供标准输入输出（`stdio`，`flowie mcp`）与内置 **HTTP 传输**（Streamable HTTP `/mcp` 与兼容旧版的 HTTP+SSE `/sse`）。AI 助手直接与正在运行的 Flowie 通信——**修改实时呈现在窗口中，一次写入的改动可按一次 <kbd>⌘Z</kbd> 全部撤销，删除的条目一律进入 30 天废纸篓**。

## 1. 在 Flowie 中开启访问权限

打开 **「设置 → Agent」** 选择权限级别：

- **关闭（Off）**：拒绝一切外部 MCP 请求（并自动停止 HTTP 服务）
- **仅读取（Read only，默认）**：允许 AI 检索、阅读大纲和查看大纲内图片，禁止修改
- **读取与写入（Read & write）**：允许新建、批量修改、更新、完成、移动、插入图片和删除条目

同页面的安全与交互选项：

- **自动聚焦到修改位置（Focus edited bullets）**：AI 修改某处时自动跳转展示对应位置。
- **图片文件夹（Image folder）**：限制 `attach_image` 工具只能读取你显式指定的这一个文件夹，Flowie 绝不读取该目录以外的任何本地文件。（查看大纲内已有图片的 `read_image` 无需设置图片文件夹。）
- **自定义指令（Custom instructions）**：可填写最多 4,000 字的纯文本约定，开启访问权限时会自动附在 Flowie 默认指令末尾，并随 `current` 一并返回。

## 2. 通过 stdio 连接（本机桌面客户端）

### Claude Code

```bash
claude mcp add flowie -- /Applications/Flowie.app/Contents/MacOS/Flowie mcp
```

### Claude Desktop / Cursor（`mcp.json`）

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

其他系统或自编译版本请将路径替换为实际可执行文件：

- **Linux**：`~/.local/bin/flowie`（或 `./target/release/flowie`），参数 `["mcp"]`
- **Windows**：`C:\Path\To\Flowie.exe`，参数 `["mcp"]`

调用工具时若 Flowie 尚未打开，`flowie mcp` 会自动拉起应用。在 Windows 和 Linux 上，还可以在 **「设置 → 通用」** 中开启**关闭窗口时保留在系统托盘**，以便后台持续响应 AI 请求。

## 3. 通过内置 HTTP / SSE 连接（无需自建中转脚本）

打开 **「设置 → Agent → HTTP 传输」** 并开启 **启用 HTTP 服务**。Flowie 会自动生成 256 位随机 Bearer token，并提供：

- **Streamable HTTP（`2025-11-25` / `2025-06-18` / `2025-03-26`）**：`http://127.0.0.1:38123/mcp`（支持 `POST`、`GET` SSE 与 `Last-Event-ID` 断线续传、`DELETE` 关闭会话）
- **旧版 HTTP+SSE（`2024-11-05`）**：`http://127.0.0.1:38123/sse`（自动下发 `/messages?sessionId=…`）

HTTP 客户端配置示例：

```json
{
  "mcpServers": {
    "flowie": {
      "url": "http://127.0.0.1:38123/mcp",
      "headers": {
        "Authorization": "Bearer <设置页中的 token>"
      }
    }
  }
}
```

### 内置安全限制

- **默认仅监听本机**：默认只绑定 `127.0.0.1`；仅当你显式开启 **允许远程连接** 时才会监听 `0.0.0.0`（供局域网或 Cloudflare Tunnel 等穿透访问），且缺少非空 Bearer token 时拒绝启动。
- **常量时间鉴权与零日志泄露**：Bearer token 采用常量时间比较，绝不写入日志，随时可点击 **重新生成** 轮换。
- **防跨站与 DNS 重绑定**：非回环且未加入 `settings.json` 中 `agent_http.allowed_origins` 的 `Origin` 一律返回 `403 Forbidden`；本机模式下非回环 `Host` 同样返回 `403`。
- **资源上限与干净退出**：单次请求体上限 `10 MiB`、并发请求上限 `64`、并发 SSE 连接上限 `16`、SSE 空闲超时 `5 分钟`。关闭开关或退出 Flowie 时会立刻断开所有 SSE 流并清理全部会话。
- **客户端防 SSRF**：作为客户端连接远端 HTTP/SSE MCP 服务器（`agent_remote_servers`）时，仅允许访问用户显式启用的 `http(s)` 地址，禁用自动重定向，并拒绝跨源 SSE `endpoint` 跳转。

## 内置 MCP 工具一览

Flowie 1.3.0 提供六个工具。升级后请重新连接客户端或刷新工具列表，并更新仍在调用旧工具的提示词。

| 工具名 | 权限 | 功能说明 |
|---|---|---|
| `current` | 读取 | 查看当前页面、搜索条件、光标或选中的条目、图片文件夹状态和自定义指令。 |
| `read` | 读取 | 用 `id` 或 `ids` 读取条目和子树，用 `query` 按[搜索语法](/zh-cn/guide/cheatsheet/#搜索过滤条件)检索，或用 `starred: true` 列出收藏。不指定范围时列出主页的直接子条目。 |
| `read_image` | 读取 | 一次查看大纲中已有的最多五张图片，无需设置图片文件夹。设置 `include_source: true` 可同时获取 SVG 预览和源码。 |
| `write` | 写入 | 在 `ops` 中一次提交最多 500 个操作。任一操作失败都不会保存这批修改，成功后可以一步撤销。 |
| `attach_image` | 写入 | 从「设置 → Agent」里指定的图片文件夹添加 PNG、JPEG、GIF、WebP 或 SVG 图片。 |
| `open` | 窗口 | 传入 `id` 在 Flowie 窗口中打开已有条目。只想获取链接时，可向 `read` 请求 `url` 字段。 |

### 升级到 1.3.0 后如何修改提示词

- 把 `search` 改成 `read`，传入 `{"query":"#项目 is:open"}` 来搜索。把 `starred` 改成 `read`，传入 `{"starred":true}` 来查看收藏。
- `read` 默认返回 JSON，其中包含修订号、条目短 ID 和正文。也可以用 `home`、`current`、`today` 或 `2026-12-28` 这样的日期作为 ID。需要 Outline MD 时指定 `format: "outline"`。
- 把 `batch` 和原先单独调用的编辑工具改成 `write`。每项操作的 `op` 可用 `create`、`patch`、`journal`、`update`、`complete`、`move` 或 `delete`。将 `read` 返回的修订号传给 `if_revision`，可以避免覆盖读取之后发生的修改。

次版本升级可能更名或移除工具。升级时请查看更新日志并刷新客户端的工具列表。
