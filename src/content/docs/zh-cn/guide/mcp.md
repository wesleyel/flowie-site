---
title: 连接 AI 助手 (MCP)
description: 通过内置 MCP 服务将 Claude Code、Claude Desktop 或 Cursor 接入正在运行的 Flowie，实时读写大纲并享受单步撤销保障。
---

Flowie 内置标准输入输出（`stdio`）模式的 [Model Context Protocol (MCP)](https://modelcontextprotocol.io) 服务端（`flowie mcp`）。AI 助手通过本机连接直接与正在运行的 Flowie 通信——**修改实时呈现在窗口中，每一次工具调用都只占一步 <kbd>⌘Z</kbd> 撤销，删除的条目一律进入 30 天废纸篓**。

## 1. 在 Flowie 中开启访问权限

打开 **「设置 → Agent」** 选择权限级别：

- **关闭（Off）**：拒绝一切外部 MCP 请求
- **仅读取（Read only，默认）**：允许 AI 检索和阅读大纲，禁止修改
- **读取与写入（Read & write）**：允许新建、更新、完成、移动和删除条目

同页面的安全与交互选项：

- **聚焦被编辑的条目（Focus edited bullets）**：AI 修改某处时自动跳转展示对应位置。
- **图片文件夹（Image folder）**：限制 `attach_image` 工具只能读取你显式指定的这一个文件夹，Flowie 绝不读取该目录以外的任何本地文件。

## 2. 在 AI 客户端注册 Flowie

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

## 内置 MCP 工具一览

| 工具名 | 权限 | 功能说明 |
|---|---|---|
| `current` | 读取 | 返回当前打开的页面、生效的搜索条件及光标/选中的条目 |
| `search` | 读取 | 使用 Flowie 完整[搜索语法](/zh-cn/guide/cheatsheet/#搜索过滤条件)检索全库 |
| `read` | 读取 | 将一个或多个子树导出为带短 ID（如 `[id:3f9a1c]`）的 Markdown；入参支持 4 位以上唯一十六进制前缀、`home`、`current`、`today` 或 `YYYY-MM-DD` |
| `starred` | 读取 | 列出星标页面与已保存的搜索 |
| `create` | 写入 | 按缩进插入多级 Markdown 列表（支持待办、标题、引用、备注、公式与标签），合并为单步撤销 |
| `journal` | 写入 | 向今日或指定 `YYYY-MM-DD` 日记页追加列表条目（不存在时自动建页） |
| `update` | 写入 | 修改条目的正文、备注、完成状态、折叠状态或块类型 |
| `complete` | 写入 | 标记条目完成或重新打开 |
| `move` | 写入 | 将一个或多个条目移入指定父节点或紧跟某条目之后 |
| `delete` | 写入 | 将条目移入 30 天废纸篓 |
| `attach_image` | 写入 | 从已授权的**图片文件夹**插入图片条目与说明 |
| `batch` | 写入 | 原子批量执行多条 `create` / `journal` / `update` / `complete` / `move` / `delete`（全成功或全回滚、单步撤销、支持 `$key` 交叉引用） |
| `open` | 界面 | 在 Flowie 窗口中打开并聚焦指定条目或日记页 |

## 接口兼容性承诺

同一大版本（Major）内，MCP 工具名称、必填参数与返回结构保持向后兼容。任何拟废弃的工具或参数都会先在工具描述与本文档中标记 **Deprecated**，至少间隔一个次版本（Minor）后才会移除。
