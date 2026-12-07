---
title: Translating Flowie
description: Add or refine interface translations for Flowie's desktop, browser, and iOS apps.
---

## Desktop & browser locales

Desktop and browser UI strings live in [`crates/flowie-ui/locales/<code>.json`](https://github.com/wesleyel/flowie/tree/main/crates/flowie-ui/locales), with `en.json` serving as the source of truth and fallback.

- To add a new language, create `crates/flowie-ui/locales/<code>.json` with `meta.name` set to the language's native name — it automatically appears in **Settings → About → Language**.
- In Rust code, look up localized strings via `t!("menu.file.title")` or interpolated keys like `t!("toast.moved", count = n, target = name)`.
- Run the translation test suite to verify key coverage and `{placeholder}` parity across every locale:

```bash
cargo test -p flowie-ui -p flowie-app i18n -- --nocapture
```

## iOS string catalog

iOS translations are maintained in [`apple/FlowieApp/Resources/Localizable.xcstrings`](https://github.com/wesleyel/flowie/blob/main/apple/FlowieApp/Resources/Localizable.xcstrings) (currently English and Simplified Chinese). After editing the catalog, normalize its key ordering and formatting with:

```bash
swift scripts/apple/format-xcstrings.swift
```

Pull requests adding new languages or polishing existing wording are always welcome — see [Contributing](/dev/contributing/).
