---
title: Contributing
description: How to report bugs, propose ideas, open pull requests, and sign off contributions to Flowie.
---

Bug reports, feature discussions, and pull requests are welcome!

- **Ideas & workflows**: Start a thread in [GitHub Discussions](https://github.com/wesleyel/flowie/discussions).
- **Bugs**: Open an issue on [GitHub Issues](https://github.com/wesleyel/flowie/issues) (or use **Help → Send Feedback…** in the app).

## Before opening a pull request

Run the core workspace checks locally:

```bash
cargo fmt --all
cargo clippy --workspace --all-targets --locked
cargo test --workspace --locked
```

CI runs these across macOS, Windows, and Linux with warnings treated as errors, alongside the additional checks documented in [Building from Source](/dev/building/#local-ci-checks) and `cargo deny check` (`deny.toml`).

### Pull request guidelines

- **One logical topic per pull request**: Keep fixes, refactors, and features cleanly separated.
- **Changelogs**: Record user-visible changes under `## [Unreleased]` in `CHANGELOG.md` and `CHANGELOG.zh-CN.md` (`新增` / `变更` / `修复`); mention it in your PR description if you need help with the Chinese entry.
- **Localization & tutorial**: Route new UI strings through `t!(…)` in `crates/flowie-ui/locales/en.json` (and `zh-CN.json` if you can; see [Translating Flowie](/dev/translations/)), and document new user features in `crates/flowie-app/tutorial/<locale>.md`.
- **Architecture**: Keep a feature's state, actions, and rendering together, and keep GPUI dependencies out of `flowie-core`, `flowie-doc`, `flowie-sync`, and `flowie-editor` (see [`docs/dev/workspace.md`](https://github.com/wesleyel/flowie/blob/main/docs/dev/workspace.md) in the source repository).

## Licensing of contributions

Flowie is published under the [GNU General Public License v3.0 or later](https://github.com/wesleyel/flowie/blob/main/LICENSE). Because official builds are also distributed through the Apple App Store — whose terms impose restrictions incompatible with pure GPL distribution — contributors grant one additional permission:

> By submitting a contribution, you license it under the **GPL-3.0-or-later** **and** grant Wesley Yang a perpetual, worldwide, non-exclusive, royalty-free license to distribute it, as part of Flowie, through the Mac App Store, iOS App Store, and other app stores under their respective terms.

Add a `Signed-off-by:` trailer to your commits (`git commit -s`) to confirm that you authored the contribution (or have the right to submit it) and agree to the terms above.
