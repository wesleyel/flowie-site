---
title: 贡献指南与许可协议
description: 如何反馈问题、讨论新点子、提交 Pull Request 以及签署贡献者授权声明。
---

欢迎提交问题报告、功能讨论与代码贡献！

- **使用交流与新功能建议**：请前往 [GitHub Discussions](https://github.com/wesleyel/flowie/discussions) 发起讨论。
- **Bug 反馈**：请在 [GitHub Issues](https://github.com/wesleyel/flowie/issues) 提交（应用内选择 **「帮助 → 发送反馈…」** 可自动填入版本与系统信息）。

## 提交 Pull Request 前的检查

请在本地先通过基础工作区检查：

```bash
cargo fmt --all
cargo clippy --workspace --all-targets --locked
cargo test --workspace --locked
python3 scripts/devops/check.py
```

CI 会在 macOS、Windows 和 Linux 三端将编译警告视为错误执行上述检查，并运行[从源码编译](/zh-cn/dev/building/#本地-ci-检查清单)中列出的数据库快照、WASM 检查与 `cargo deny check`（`deny.toml`）。

### 代码提交约定

- **保持单一主题**：每个 PR 聚焦一件事，不要把无关的重构、修复与新功能混在一起。
- **双语更新日志**：面向用户的改动请同步写入仓库根目录 `CHANGELOG.md`（`Added` / `Changed` / `Fixed`）和 `CHANGELOG.zh-CN.md`（`新增` / `变更` / `修复`）的 `## [Unreleased]` 小节。
- **多语言与内置教程**：新增界面文案统一走 `t!(…)` 宏并写入 `crates/flowie-ui/locales/en.json` 与 `zh-CN.json`（详见[界面本地化与翻译](/zh-cn/dev/translations/)）；新增核心功能请同步补充到 `crates/flowie-app/tutorial/<locale>.md`。
- **分层边界**：将同一功能的状态、动作与视图放在一起，保持 `flowie-core`、`flowie-doc`、`flowie-sync` 与 `flowie-editor` 不依赖 GPUI，并保持独立基础库 `midrank`、`mathglyph`、`outlinemd`、`scrollmap` 与 `treeloom` 不耦合 Flowie 业务层（架构分层详见源码仓库的 [`docs/dev/workspace.md`](https://github.com/wesleyel/flowie/blob/main/docs/dev/workspace.md)）。

## 贡献许可说明

Flowie 应用源代码以 [GNU 通用公共许可证 v3.0 或更高版本（GPL-3.0-or-later）](https://github.com/wesleyel/flowie/blob/main/LICENSE) 开源发布（工作区内的独立基础库 `midrank`、`mathglyph`、`outlinemd`、`scrollmap` 与 `treeloom` 采用 `MIT OR Apache-2.0` 双许可，对这些 crate 的贡献遵循其双许可协议）。由于官方应用版本同时分发至 Apple App Store（其商店条款与纯 GPL 分发存在冲突），向本项目提交代码即包含以下附加授权：

> 提交贡献即表示你将该贡献以 **GPL-3.0-or-later** 许可授权，**同时**授予 Wesley Yang 一项永久、全球范围、非排他、免版税的许可，允许将其作为 Flowie 的一部分，按 Mac App Store、iOS App Store 及其他应用商店各自的条款进行分发。

在 Pull Request 模板中勾选许可确认项，确认该改动由你本人编写（或有权提交）并同意上述许可条款。
