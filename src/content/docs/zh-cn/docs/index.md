---
title: 文档总览
description: Flowie 完整中文使用手册、快捷键与搜索语法速查表、Docker 自建同步指南、MCP 智能助手接入及源码编译说明。
---

欢迎查阅 Flowie 官方文档。在文档任意位置按 <kbd>⌘K</kbd>（Windows / Linux 按 <kbd>Ctrl+K</kbd>）即可全文检索所有快捷键、搜索语法与配置说明。

## 使用指南

| 指南 | 内容概览 |
|---|---|
| [安装与更新](/zh-cn/guide/installing/) | 选择正式版、RC 或 Nightly，按平台安装并安全切换渠道 |
| [快速上手与交互导览](/zh-cn/guide/getting-started/) | 五分钟核心操作导览、「每个条目都是一页」的心智模型，以及三套开箱即用的大纲组织范式 |
| [编辑、搜索与数据管理](/zh-cn/guide/usage/) | 块类型、按光标展开的行内标记与 LaTeX 公式、双向链接、镜像、模板、搜索、导入导出、废纸篓与本地存储路径 |
| [快捷键与语法速查表](/zh-cn/guide/cheatsheet/) | 一页查全 macOS / Windows / Linux / iPad 快捷键、`/` 斜杠命令、行内标记颜色与全部搜索过滤词 |
| [多端同步与 Docker 自建](/zh-cn/guide/sync/) | 使用 Docker 部署 `ghcr.io/wesleyel/flowie-server`、配置 HTTPS 反代、离线按字段合并机制、浏览器 OPFS 与 iCloud |
| [连接 AI 助手 (MCP)](/zh-cn/guide/mcp/) | 将 Claude Code、Claude Desktop 或 Cursor 接入正在运行的 Flowie，安全读写并支持单步撤销 |

## 编译与贡献

| 指南 | 内容概览 |
|---|---|
| [从源码编译](/zh-cn/dev/building/) | macOS、Windows、Linux、iOS 与 WebAssembly 编译环境、打包脚本及本地 CI 检查 |
| [性能架构](/zh-cn/dev/architecture/) | 16.7 ms GPUI 帧预算管线、64 位整数毫像素 Fenwick 高度树（`scrollmap`）、扁平 Arena 与 `midrank`、`outlinemd`、`mathglyph` 及帧外异步管线 |
| [性能基准测试](/zh-cn/dev/performance/) | Apple M4 多版本交互式实测图表（24.7 万节点桌面交互、100 MiB / 74 万节点维基语料与核心引擎扩展性）及本地复现命令 |
| [界面本地化与翻译](/zh-cn/dev/translations/) | 桌面端 JSON 语言包与 iOS 字符串目录的维护与校验方法 |
| [贡献指南与许可协议](/zh-cn/dev/contributing/) | Pull Request 检查清单、提交流程及 GPL-3.0 与 App Store 贡献者授权说明 |

## 社区与版本动态

- **版本更新**：查看[更新日志](/zh-cn/changelog/)，或通过 [中文 RSS 源](/zh-cn/rss.xml) 订阅新版本通知。
- **问答与建议**：直接在任意文档底部留言讨论，或前往 [GitHub Discussions](https://github.com/wesleyel/flowie/discussions) 交流工作流与功能建议。
- **问题反馈**：在 [GitHub Issues](https://github.com/wesleyel/flowie/issues) 提交问题（在应用内点击 **「帮助 → 发送反馈…」** 会自动附带版本号与系统环境）。
