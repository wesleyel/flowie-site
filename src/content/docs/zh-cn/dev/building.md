---
title: 从源码编译与基准测试
description: 配置工具链，在 macOS、Windows、Linux、iOS 与 WebAssembly 上编译运行 Flowie，执行维基百科性能基准与本地 CI 检查。
---

Flowie 基于 Rust 与 [GPUI](https://gpui.rs)（通过 [gpui-kit](https://crates.io/crates/gpui-kit)）构建，数学公式采用 [RaTeX](https://github.com/erweixin/RaTeX) 原生排版。[`rust-toolchain.toml`](https://github.com/wesleyel/flowie/blob/main/rust-toolchain.toml) 固定了 Rust 工具链版本（`1.98.1`），请先通过 [rustup](https://rustup.rs) 安装。

```bash
git clone https://github.com/wesleyel/flowie.git
cd flowie
```

## 各平台前置依赖

### macOS

需 macOS 13+ 与 Xcode 命令行工具（`xcode-select --install`）。iCloud 同步模块（`crates/flowie-cloudkit`）会调用 `swiftc` 编译；本地开发可设 `FLOWIE_CLOUDKIT=0` 跳过。

### Windows

需 Windows 10/11 x64，并安装勾选了 **使用 C++ 的桌面开发** 工作负载的 Visual Studio Build Tools。

### Linux

发布包面向 glibc 2.35+（Ubuntu 22.04+）。编译前请安装开发头文件（以 Debian / Ubuntu 包名为例）：

```bash
sudo apt install pkg-config libfontconfig-dev libfreetype-dev libwayland-dev libxkbcommon-dev libxkbcommon-x11-dev libx11-xcb-dev
```

运行时需要 Vulkan 驱动、中日韩字体（如 Noto CJK）、用于系统文件对话框的 `xdg-desktop-portal`，以及 `fcitx5` 或 `IBus` 输入法框架。默认优先使用 Wayland，可通过 `FLOWIE_X11=1` 强制走 X11。

## 编译与运行

### 桌面端

在任意桌面系统直接启动开发版（传入 `FLOWIE_DB=/tmp/scratch.sqlite` 可使用临时空白大纲测试，不触碰个人数据）：

```bash
cargo run -p flowie-app
```

编译 Release 优化版并打包：

```bash
cargo build --release -p flowie-app
scripts/release/bundle-macos.sh target/release/flowie Flowie flowie.spokey.cn   # macOS：生成 build/Flowie.app（ad-hoc 签名）
scripts/release/bundle-linux.sh target/release/flowie                           # Linux：生成 tar.gz，若装有 appimagetool 同时生成 AppImage
```

Windows 下直接运行 `.\target\release\flowie.exe`。

### iOS 模拟器

需要 Xcode、[Tuist](https://tuist.dev) 与 iOS 26+ SDK（模拟器构建无需开发者证书签名）：

```bash
scripts/apple/build-ios-ffi.sh    # 每次修改 Rust 代码后需重跑
cd apple/FlowieApp && tuist generate --no-open
xcodebuild -workspace Flowie.xcworkspace -scheme Flowie \
    -destination 'platform=iOS Simulator,name=iPhone Air' -derivedDataPath ../../build/ios/DerivedData build
xcrun simctl install booted ../../build/ios/DerivedData/Build/Products/Debug-iphonesimulator/Flowie.app
xcrun simctl launch booted flowie.spokey.cn
```

### 浏览器端（WebAssembly）

需要 Node 22+、`wasm32-unknown-unknown` 目标与 `llvm-tools`（安装 Binaryen 的 `wasm-opt` 可进一步压缩体积）：

```bash
rustup target add wasm32-unknown-unknown && rustup component add llvm-tools
scripts/release/build-web.sh      # 编译 WASM 并输出静态站点至 web/dist
```

将 `web/dist` 部署在任意 HTTPS 站点或 `localhost`（或运行 `flowie-server serve --web web/dist`）。前端联调可运行 `cd web && npm run dev`（自动将 `/v1/` 代理至本地 `flowie-server`）。

## 可复现的维基百科大型大纲基准测试

安装 Python 3 与 [hyperfine](https://github.com/sharkdp/hyperfine) 后，可使用 100 MiB 级中英文维基百科真实语料（25 万～74 万节点，背景详见 [Discussion #34](https://github.com/wesleyel/flowie/discussions/34)）复测冷启动首帧、整页折叠与整页展开耗时：

```bash
just bench-wiki
# 或手动拉取固定的 2023 年 11 月 Wikimedia 公共语料并运行：
python3 scripts/bench/fetch.py wikipedia
python3 scripts/bench/wikipedia.py target/bench-data/public-wiki/wiki-zh.md target/bench-data/public-wiki/wiki-en.md
```

测量样本、输入哈希与各阶段中位数 / P95 指标会保存在 `target/bench-data/results/` 下。

## 本地 CI 检查清单

提交 PR 前建议在本地跑通与 `.github/workflows/ci.yml` 一致的检查（也可直接用仓库根目录的 [`justfile`](https://github.com/wesleyel/flowie/blob/main/justfile)）：

```bash
cargo fmt --all -- --check
RUSTFLAGS="-D warnings" cargo clippy --workspace --all-targets --locked
RUSTFLAGS="-D warnings" cargo test --workspace --locked
scripts/ci/check-formats.sh
scripts/ci/check-crates.sh
scripts/release/release-notes.sh --check
cargo check --locked -p flowie-core -p flowie-sync -p midrank -p mathglyph -p scrollmap -p treeloom --no-default-features --target wasm32-unknown-unknown
scripts/ci/wasm-check.sh
```

其中 `scripts/ci/check-crates.sh` 用于校验工作区内的 4 个独立发布库（`midrank`、`mathglyph`、`scrollmap`、`treeloom`）：清单元数据、双许可证文件、`--no-default-features` 与 `--all-features` 下的 clippy / 单元测试 / 文档测试、`wasm32-unknown-unknown`、docs.rs 文档构建及 `cargo package`（传入 `--quick` 仅做快速元数据与打包列表检查）。

升级 `gpui-kit` 后可运行 `scripts/ci/check-gpui-patches.sh --check` 核对 `third_party/gpui-pre-*` 本地补丁；此外还可使用 `cargo run -p mathglyph --features gpui --example math_demo` 打开公式排版演示窗，或用 `cargo test -p flowie-ui -p flowie-app i18n -- --nocapture` 检查翻译覆盖率。
