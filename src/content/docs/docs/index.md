---
title: Documentation Overview
description: Complete user guides, keyboard & search cheat sheets, self-hosted Docker sync setup, MCP AI integration, and source build instructions for Flowie.
---

Welcome to the Flowie documentation. Press <kbd>⌘K</kbd> (or <kbd>Ctrl+K</kbd>) anywhere in the docs to search every guide, shortcut, and syntax rule instantly.

## User Guide

| Guide | What you'll learn |
|---|---|
| [Install & Update](/guide/installing/) | Choose Stable, RC or Nightly, install by platform, and switch channels safely |
| [Getting Started & Tutorial](/guide/getting-started/) | Five-minute interactive walkthrough, core outlining model ("every bullet is a page"), and three ready-to-use workflows |
| [Using Flowie](/guide/usage/) | Editing, block types, cursor-aware markup & LaTeX math, links, mirrors, templates, search, import/export, Trash, and local storage paths |
| [Shortcuts & Syntax Cheat Sheet](/guide/cheatsheet/) | Single-page reference for macOS / Windows / Linux / iPad shortcuts, `/` slash commands, inline formatting, and search filters |
| [Sync & Self-Hosting](/guide/sync/) | Run `ghcr.io/wesleyel/flowie-server` with Docker, configure HTTPS, understand field-level offline merging, browser OPFS, and iCloud |
| [AI Assistants (MCP)](/guide/mcp/) | Connect Claude Code, Claude Desktop, or Cursor to read and edit your live outline with one-step undo safety |

## Build & Contribute

| Guide | What you'll learn |
|---|---|
| [Building from Source](/dev/building/) | Platform toolchains (macOS, Windows, Linux, iOS, WebAssembly), packaging scripts, and local CI checks |
| [Performance Architecture](/dev/architecture/) | 16.7 ms GPUI frame pipeline, `i64` Fenwick row height map (`scrollmap`), flat arena + `midrank`, `outlinemd`, `mathglyph`, and off-frame search/WAL |
| [Benchmarks](/dev/performance/) | Interactive multi-release Apple M4 charts across 247k desktop interactions, 100 MiB (740k-node) Wikipedia corpora, and core scaling |
| [Translating Flowie](/dev/translations/) | Adding or updating desktop JSON locales and iOS string catalogs |
| [Contributing](/dev/contributing/) | Pull request checklist, code conventions, and GPL-3.0 + App Store contributor licensing |

## Community & Updates

- **What's New**: Browse the [Changelog](/changelog/) or subscribe via [RSS](/rss.xml).
- **Questions & Ideas**: Ask a question at the bottom of any guide or join [GitHub Discussions](https://github.com/wesleyel/flowie/discussions).
- **Bug Reports**: Open an issue on [GitHub Issues](https://github.com/wesleyel/flowie/issues) (or choose **Help → Send Feedback…** inside Flowie to pre-fill your version and OS).
