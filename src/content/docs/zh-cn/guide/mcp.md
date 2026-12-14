---
title: 连接 AI 助手 (MCP)
description: 通过内置 MCP 服务（stdio 与 Streamable HTTP / SSE）将 Claude Code、Claude Desktop、Cursor 或远程 AI 助手接入正在运行的 Flowie，实时读写大纲并享受单步撤销保障。
---

Flowie 内置 [Model Context Protocol (MCP)](https://modelcontextprotocol.io) 服务端（支持 `2025-11-25` 并向后兼容至 `2024-11-05`），同时提供标准输入输出（`stdio`，`flowie mcp`）与内置 **HTTP 传输**（Streamable HTTP `/mcp` 与兼容旧版的 HTTP+SSE `/sse`）。AI 助手直接与正在运行的 Flowie 通信——**修改实时呈现在窗口中，每一次工具调用都只占一步 <kbd>⌘Z</kbd> 撤销，删除的条目一律进入 30 天废纸篓**。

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

| 工具名 | 权限 | 功能说明 |
|---|---|---|
| `current` | 读取 | 返回当前打开的页面、生效的搜索条件、光标/选中的条目、图片文件夹状态与自定义指令 |
| `search` | 读取 | 使用 Flowie 完整[搜索语法](/zh-cn/guide/cheatsheet/#搜索过滤条件)检索全库 |
| `read` | 读取 | 将一个或多个子树导出为带短 ID（如 `[id:3f9a1c]`）的 Markdown；入参支持 4 位以上唯一十六进制前缀、`home`、`current`、`today` 或 `YYYY-MM-DD`；`format: "outline"` 支持无损往返 |
| `read_image` | 读取 | 查看大纲内已有的图片（每次最多 5 张；位图自动缩放、SVG 默认光栅化为 PNG，传 `include_source: true` 可附带 SVG 源码） |
| `starred` | 读取 | 列出星标页面与已保存的搜索 |
| `create` | 写入 | 按缩进插入多级 Outline MD 列表（支持待办、标题、引用、备注、公式、标签、镜像、星标、折叠与 `[at:…]` / `[after:…]` 锚点），合并为单步撤销 |
| `patch` | 写入 | 原子批量修改多处条目（正文、备注、局部替换、星标、折叠、移动、删除、镜像），单步撤销 |
| `journal` | 写入 | 向今日或指定 `YYYY-MM-DD` 日记页追加列表条目（不存在时自动建页） |
| `update` | 写入 | 修改条目的正文、备注、完成状态、折叠状态或块类型 |
| `complete` | 写入 | 标记条目完成或重新打开 |
| `move` | 写入 | 将一个或多个条目移入指定父节点或紧跟某条目之后 |
| `delete` | 写入 | 将条目移入 30 天废纸篓 |
| `attach_image` | 写入 | 从已授权的**图片文件夹**插入图片条目与说明 |
| `batch` | 写入 | 原子批量执行多条 `create` / `patch` / `journal` / `update` / `complete` / `move` / `delete`（全成功或全回滚、单步撤销、支持 `$key` 交叉引用） |
| `open` | 界面 | 在 Flowie 窗口中打开并聚焦指定条目或日记页 |

## 接口兼容性承诺

同一大版本（Major）内，MCP 工具名称、必填参数与返回结构保持向后兼容。任何拟废弃的工具或参数都会先在工具描述与本文档中标记 **Deprecated**，至少间隔一个次版本（Minor）后才会移除。
