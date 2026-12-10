---
title: 多端同步与 Docker 自建
description: 使用 Docker 部署自建 flowie-server 同步桌面与网页端大纲，或在 App Store 版本中使用私有 iCloud 同步。
---

Flowie 的大纲始终优先保存在本地设备。需要跨设备同步时，提供两种免账号绑定的同步路径：

> **只在 Mac、iPhone 和 iPad 之间同步？** [App Store 版](https://apps.apple.com/cn/app/id6835913837)（一次买断，无订阅，三端通用）内置了私有 **iCloud** 同步，无需自建服务器。若需要跨 Windows、Linux 或网页版同步，请参考下方步骤部署 `flowie-server`。

打开 **「设置 → 同步」** 选择同步后端：

- **iCloud**：适用于 [App Store 版](https://apps.apple.com/cn/app/id6835913837)（Mac、iPhone 与 iPad 通用）。
- **自己的服务器（`flowie-server`）**：适用于全部桌面端（macOS、Windows、Linux）与浏览器网页版。

## 使用自建服务器同步（`flowie-server`）

`flowie-server` 仅负责存储记录与图片附件，每台设备基于混合逻辑时钟（HLC）**按字段粒度**离线合并变更，多端离线并发编辑也能平滑收敛。

### 使用 Docker 部署（推荐）

多架构镜像（`linux/amd64` 与 `linux/arm64`）发布于 GitHub Container Registry：`ghcr.io/wesleyel/flowie-server`。

配合仓库的 [`docker/docker-compose.yml`](https://github.com/wesleyel/flowie/blob/main/docker/docker-compose.yml)：

```bash
docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml exec flowie-server flowie-server token add laptop   # 每台设备签发一个独立令牌，仅明文展示一次
```

或直接通过 `docker run` 启动：

```bash
docker run -d --name flowie-server --restart unless-stopped \
  -p 127.0.0.1:8787:8787 -v flowie-data:/data \
  ghcr.io/wesleyel/flowie-server:latest

docker exec flowie-server flowie-server token add laptop
```

服务端默认在 `127.0.0.1:8787` 监听明文 HTTP。生产环境请在前面挂载一层 TLS 反向代理（如 Caddy 或 Nginx），让各客户端通过 `https://` 连接：

```text
# Caddyfile 示例
sync.example.com {
  reverse_proxy 127.0.0.1:8787
}
```

每个令牌均可读写该服务器上的整份大纲；日常可通过 `token list` 查看已签发设备，或用 `token revoke <名称>` 随时吊销令牌。

### 从源码编译运行

```bash
cargo build --release -p flowie-server
./target/release/flowie-server token add laptop
./target/release/flowie-server serve --listen 127.0.0.1:8787
```

常用启动参数：

- `--db PATH` — SQLite 数据库路径（默认 `flowie-server.sqlite`）
- `--blobs DIR` — 同步图片附件存放目录（默认 `blobs`）
- `--listen ADDR` — 监听地址（默认 `127.0.0.1:8787`）
- `--web DIR` — 可选：同源托管前端网页版静态产物（如 `web/dist`）

### 在客户端开启同步

在 **「设置 → 同步」** 中选择 **「我自己的服务器」**，填入 `https://` 地址与该设备的令牌。顶栏云朵图标会实时反映同步状态，离线期间的修改会在网络恢复后自动推送。

- **首次同步前自动备份**：第一次连接同步前，本地数据库会自动备份为 `flowie.sqlite.before-sync-<时间>`。
- **冲突副本零丢失**：当两台设备离线同时修改了同一条目的正文时，较新版本生效，被覆盖的文本会自动留档至 **「设置 → 同步 → 冲突副本」**，绝不静默丢字。
- **从服务器重新开始**：用服务器版本完整替换本机大纲，同时将旧本机库备份为 `flowie.sqlite.replaced-<时间>`。
- **视图状态设备独立**：条目的折叠/展开、当前所在页面和滚动位置仅保留在本机，互不干扰。

## 浏览器预览版

打开 [https://flowie.org/app/](/app/) 无需任何后端即可直接使用，大纲与图片保存在浏览器的源私有文件系统（**OPFS**）中，支持离线运行与安装为独立 PWA 应用。同样可在 **「设置 → 同步」** 中接入自建 `flowie-server`。

你也可以运行 `cargo xtask web build` 构建 `web/dist` 后托管在自己的任意 HTTPS 静态站点，或通过 `flowie-server serve --web web/dist` 一并托管。

> **提示**：部分浏览器（如未安装为桌面/主屏应用的 Safari 在连续 7 天未访问后）可能会自动清理站点本地存储。建议将其安装为 PWA、开启自建服务器同步，或定期导出备份。在无痕浏览等不支持 OPFS 的环境下，**「设置 → 关于」** 会提示 *仅内存（不保存）*。

## iCloud 同步（App Store 版）

[App Store](https://apps.apple.com/cn/app/id6835913837) 上的 Mac（macOS 14+）、iPhone 与 iPad 通用买断版通过你的 Apple 账户私有 CloudKit 数据库自动加密同步（在 Mac 版中打开 **「设置 → 同步」** 选择 **iCloud** 即可启用，iOS 端登录系统 iCloud 即自动生效）。从 GitHub Releases、Homebrew 或源码安装的开源版不包含 Apple 专有签名权限，请使用上方 `flowie-server` 自建同步。退出 iCloud 账号只会暂停同步，设备本地大纲完整保留。
