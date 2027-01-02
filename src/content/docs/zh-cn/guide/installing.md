---
title: 安装与更新 Flowie
description: 选对正式版、RC 或 Nightly 渠道，按平台安装，并在保留大纲数据的前提下安全更新。
---

从[下载中心](/zh-cn/download/)开始。日常笔记和大纲推荐使用 **正式版（Stable）**；想提前测试新功能和修复，再主动选择 **RC**。开源桌面安装包均可免费使用。

## 选择更新渠道

| 渠道 | 接收哪些版本 | 适合谁 |
|---|---|---|
| **正式版（Stable）** | 最新已发布正式版本（`X.Y.Z`），含补丁修复 | 日常使用 |
| **RC 候选版** | 按版本顺序选取最新正式版或候选版（`X.Y.Z-rc.N`） | 提前测试功能和修复；建议先备份 |
| **Nightly** | 来自 main 开发分支的实验性构建，与正式发布标签相互独立 | 使用隔离数据进行进阶测试 |

RC 也会接收正式版；没有比正式版更新的候选版时，RC 渠道跟随正式版，直至下一候选版发布。正式渠道不会收到 RC。桌面发布不再另设 Alpha 或 Beta 渠道。

:::caution[关于 Nightly]
CI 中的 Nightly 暂存构建不代表已向公众发布。是否存在经批准的安装包，以[下载页 Nightly 区域](/zh-cn/download/#nightly)为准。Nightly 不会由正式版或 RC 替代；切入或退出 Nightly 要手动安装兼容版本，并使用隔离测试数据。
:::

## 按平台安装

| 平台 | 建议安装方式 | 更新方式 |
|---|---|---|
| macOS 13+，Apple 芯片或 Intel | [Homebrew](#使用-homebrew-安装-macos-版) 或已签名公证的 [DMG](/zh-cn/download/#macos) | 直接 DMG：应用内更新；Homebrew：对应 cask |
| Windows 10/11，x64 | 当前用户的[安装包或便携 ZIP](/zh-cn/download/#windows) | 直接安装版应用内更新 |
| Linux x86_64，glibc 2.35+ | [AppImage 或 tar.gz](/zh-cn/download/#linux) | 直接安装版应用内更新 |
| Mac、iPhone、iPad | [App Store](https://apps.apple.com/cn/app/id6835913837) 版，支持私有 iCloud 同步 | App Store |
| 浏览器 | [打开网页版](/app/)（持续更新的预览版） | 官网构建 |

Windows、Linux 桌面版仍属于平台预览，即使安装的是正式发布渠道的版本。目前没有这两个平台的 ARM64 桌面安装包；ARM64 Docker 镜像属于独立的[自建同步服务](/zh-cn/guide/sync/)。测试包管理器清单不等于已经在对应包仓库正式上架。

### 使用 Homebrew 安装 macOS 版

两个 cask 只能选一个。它们安装至同一个 `/Applications/Flowie.app`，并共享开源版的数据目录。

**正式版（推荐）**

```bash
brew install --cask wesleyel/tap/flowie
brew upgrade --cask wesleyel/tap/flowie
```

**RC（主动参与测试）**

```bash
brew install --cask wesleyel/tap/flowie@rc
brew upgrade --cask wesleyel/tap/flowie@rc
```

:::tip[Homebrew 6 信任机制]
使用上面的完整名称安装时，Homebrew 只信任所选 cask。如果已有安装或短名称命令提示 cask 尚未受到信任，请仅信任实际使用的 cask，无需扩大至整个 tap：

```bash
brew trust --cask wesleyel/tap/flowie
# RC 渠道则使用：
brew trust --cask wesleyel/tap/flowie@rc
```

详见 Homebrew 官方 [Tap Trust](https://docs.brew.sh/Tap-Trust) 文档。旧版 Homebrew 可能没有 `brew trust` 命令。
:::

通过 Homebrew 安装的副本由 Homebrew 管理更新，请使用对应 cask 的 `brew upgrade --cask`，不在应用内自行替换该副本；如果旧 Flowie 版本仍显示自动更新开关，请关闭它。

### 直接安装桌面包

在下载页的[正式版](/zh-cn/download/)或 [RC](/zh-cn/download/#rc) 区域选择匹配操作系统与架构的包。在提供 SHA-256 校验和时，先核对下载文件再运行。Windows 安装包只安装给当前用户，便携 ZIP 也可选；更新时保持原安装类型。

包含 1.3.1 RC 渠道界面的直接安装桌面版可在**「设置 → 关于」**中选择正式版、RC 或 Nightly；旧版可能显示“接收预发布版本”之类的开关。切换渠道不会强制降级，例如已安装 RC 比当前正式版更新时，正式渠道不会安装较旧版本。

### App Store 和网页版

App Store 版由 Apple 独立更新。维护者提供测试构建并邀请测试用户时，可通过 Apple 的 [TestFlight](https://developer.apple.com/testflight/) 参与预览；本文不表示存在正在开放的公开 TestFlight 邀请。桌面 RC 与 Nightly 安装包不会更新 App Store 版。

[网页版](/app/) 是来自 main 的持续更新预览版，不属于桌面 RC 或 Nightly。本地存储和离线备份详见[多端同步与 Docker 自建](/zh-cn/guide/sync/#浏览器预览版)。

## 切换渠道，保留数据

1. 退出 Flowie，备份[本地数据库、图片和设置](/zh-cn/guide/usage/#本地数据保存位置)；也可以导出 `.flowie` 分享包作为便携副本。
2. Homebrew 用户先卸载**当前使用的 cask**，不要加 `--zap`。例如从正式版切换到 RC：

   ```bash
   brew uninstall --cask wesleyel/tap/flowie
   brew install --cask wesleyel/tap/flowie@rc
   ```

3. 切回正式版时，等待不低于已安装 RC 且与数据兼容的正式版。卸载 `wesleyel/tap/flowie@rc`（不加 `--zap`），再安装 `wesleyel/tap/flowie`。
4. 不要覆盖安装 Mac App Store 版。两个版本的数据目录不同，如需迁移，见[本地数据保存位置](/zh-cn/guide/usage/#本地数据保存位置)。
5. 测试 Nightly 或未经验证的降级操作时，请使用独立测试数据库或确认兼容的备份，不直接使用日常大纲。

:::danger[请勿使用 --zap]
`brew uninstall --zap` 可能删除 Flowie 的大纲数据，不属于渠道切换步骤。
:::

下一步：[快速上手](/zh-cn/guide/getting-started/) · [编辑、搜索与数据管理](/zh-cn/guide/usage/) · [更新日志](/zh-cn/changelog/)
