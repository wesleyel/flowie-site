---
title: 界面本地化与翻译
description: 为 Flowie 桌面端、浏览器版与 iOS 应用新增语言支持或改进现有翻译。
---

## 桌面端与浏览器语言包

桌面端与网页版的全部界面文案存放在 [`crates/flowie-ui/locales/<code>.json`](https://github.com/wesleyel/flowie/tree/main/crates/flowie-ui/locales)，以 `en.json` 作为基准源与缺省回退。

- 新增语言只需在该目录下添加对应的 `<code>.json` 文件，并将 `meta.name` 设为该语言的母语名称，即可自动出现在 **「设置 → 关于 → 语言」** 下拉列表中。
- Rust 代码中统一通过 `t!("menu.file.title")` 或带命名参数的 `t!("toast.moved", count = n, target = name)` 引用文案。
- 修改或新增翻译后，运行以下测试校验键值覆盖率及 `{placeholder}` 占位符一致性：

```bash
cargo test -p flowie-ui -p flowie-app i18n -- --nocapture
```

## iOS 字符串目录

iOS 端本地化文案维护在 [`apple/FlowieApp/Resources/Localizable.xcstrings`](https://github.com/wesleyel/flowie/blob/main/apple/FlowieApp/Resources/Localizable.xcstrings)（目前包含英文与简体中文）。编辑完成后请运行格式化脚本保持键序稳定：

```bash
swift scripts/apple/format-xcstrings.swift
```

欢迎提交新增语种或润色措辞的 Pull Request，提交流程请参见[贡献指南与许可协议](/zh-cn/dev/contributing/)。
