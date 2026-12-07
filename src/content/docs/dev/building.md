---
title: Building from Source
description: Set up platform toolchains, compile Flowie on macOS, Windows, Linux, iOS, and WebAssembly, run the Wikipedia benchmark, and pass local CI checks.
---

Flowie is written in Rust on [GPUI](https://gpui.rs) (via [gpui-kit](https://crates.io/crates/gpui-kit)), with [RaTeX](https://github.com/erweixin/RaTeX) for native math typesetting. [`rust-toolchain.toml`](https://github.com/wesleyel/flowie/blob/main/rust-toolchain.toml) pins the Rust toolchain (`1.98.1`); install it with [rustup](https://rustup.rs).

```bash
git clone https://github.com/wesleyel/flowie.git
cd flowie
```

## Platform prerequisites

### macOS

macOS 13+ and the Xcode Command Line Tools (`xcode-select --install`). iCloud sync (`crates/flowie-cloudkit`) compiles with `swiftc`; set `FLOWIE_CLOUDKIT=0` to skip it during local builds.

### Windows

Windows 10/11 x64 and Visual Studio Build Tools with the **Desktop development with C++** workload.

### Linux

Release binaries target glibc 2.35+ (Ubuntu 22.04+). Install build headers (Debian/Ubuntu package names):

```bash
sudo apt install pkg-config libfontconfig-dev libfreetype-dev libwayland-dev libxkbcommon-dev libxkbcommon-x11-dev libx11-xcb-dev
```

At runtime, Flowie uses a Vulkan driver, a CJK font (such as Noto CJK), `xdg-desktop-portal` for native file dialogs, and `fcitx5` or `IBus` for input methods. Wayland is preferred automatically; set `FLOWIE_X11=1` to force X11.

## Build and run

### Desktop

Run a development build on any desktop OS (pass `FLOWIE_DB=/tmp/scratch.sqlite` to test against a temporary database):

```bash
cargo run -p flowie-app
```

Build optimized release binaries and platform bundles:

```bash
cargo build --release -p flowie-app
scripts/release/bundle-macos.sh target/release/flowie Flowie flowie.spokey.cn   # macOS: build/Flowie.app (ad-hoc signed)
scripts/release/bundle-linux.sh target/release/flowie                           # Linux: tar.gz + AppImage (if appimagetool is installed)
```

On Windows, run `.\target\release\flowie.exe`.

### iOS Simulator

Requires Xcode, [Tuist](https://tuist.dev), and the iOS 26+ SDK (Simulator builds need no Apple Developer signing):

```bash
scripts/apple/build-ios-ffi.sh    # rerun whenever Rust code changes
cd apple/FlowieApp && tuist generate --no-open
xcodebuild -workspace Flowie.xcworkspace -scheme Flowie \
    -destination 'platform=iOS Simulator,name=iPhone Air' -derivedDataPath ../../build/ios/DerivedData build
xcrun simctl install booted ../../build/ios/DerivedData/Build/Products/Debug-iphonesimulator/Flowie.app
xcrun simctl launch booted flowie.spokey.cn
```

### Browser (WebAssembly)

Requires Node 22+, the `wasm32-unknown-unknown` target, and `llvm-tools` (plus `wasm-opt` from Binaryen for size optimization):

```bash
rustup target add wasm32-unknown-unknown && rustup component add llvm-tools
scripts/release/build-web.sh      # builds WASM pkg + static site in web/dist
```

Serve `web/dist` over HTTPS or `localhost` (or `flowie-server serve --web web/dist`). For live frontend development, `cd web && npm run dev` proxies `/v1/` to a local `flowie-server`.

## Reproducible Wikipedia benchmark

With Python 3 and [hyperfine](https://github.com/sharkdp/hyperfine) installed, you can benchmark cold open, full collapse, and full expand across 100 MiB+ Chinese and English Wikipedia outlines (250k–740k bullets; background in [Discussion #34](https://github.com/wesleyel/flowie/discussions/34)):

```bash
just bench-wiki
# or manually fetch the pinned Nov 2023 Wikimedia corpus and run:
python3 scripts/bench/fetch.py wikipedia
python3 scripts/bench/wikipedia.py target/bench-data/public-wiki/wiki-zh.md target/bench-data/public-wiki/wiki-en.md
```

Each run outputs SHA-256 hashes, node counts, `wall-clock.json`, and per-phase median / P95 latencies under `target/bench-data/results/`.

## Local CI checks

Before opening a pull request, verify the checks run by `.github/workflows/ci.yml` (also wrapped in the [`justfile`](https://github.com/wesleyel/flowie/blob/main/justfile)):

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

`scripts/ci/check-crates.sh` validates the four standalone crates (`midrank`, `mathglyph`, `scrollmap`, `treeloom`): manifests, dual-license files, package contents, clippy/tests/doctests for `--no-default-features` and `--all-features`, `wasm32-unknown-unknown`, docs.rs `cargo doc`, and `cargo package` (pass `--quick` for manifest and package-list checks only).

After a `gpui-kit` bump, `scripts/ci/check-gpui-patches.sh --check` diffs `third_party/gpui-pre-*` against upstream. Also useful: `cargo run -p mathglyph --features gpui --example math_demo` (math playground) and `cargo test -p flowie-ui -p flowie-app i18n -- --nocapture` (translation coverage).
