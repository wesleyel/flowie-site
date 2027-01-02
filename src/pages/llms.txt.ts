import type { APIRoute } from 'astro';
import { SITE } from '../data/site';

export const GET: APIRoute = () => {
  const body = `# Flowie

> Flowie is a fast, keyboard-first outliner written in Rust on GPUI. You can zoom into any bullet, link or mirror it elsewhere, add images, keep a daily journal, embed live queries, and write native LaTeX math. Your notes and images stay on your devices in a local SQLite database (or browser OPFS), optionally synced through iCloud (App Store) or a self-hosted \`flowie-server\` (Docker on GHCR). Flowie is free and open-source software under GPL-3.0-or-later, with English and Simplified Chinese (简体中文) interfaces.

Key facts:

- Flowie is available as a one-time Universal Purchase on the [App Store](${SITE.appStoreUrl}) across Mac, iPhone, and iPad (with private iCloud sync and automatic updates, supporting solo development), and as free open-source builds on macOS 13+ (Apple silicon or Intel), Windows 10/11 x64, Linux x86_64 (glibc 2.35+), and [in the browser](${SITE.url}/app/). Or [build from source](${SITE.url}/dev/building/).
- Self-hosted sync uses \`flowie-server\`, published as multi-arch Docker images (\`linux/amd64\`, \`linux/arm64\`) at \`ghcr.io/wesleyel/flowie-server\` ([sync guide](${SITE.url}/guide/sync/)).
- See the [downloads page](${SITE.url}/download/) for packages, checksums, Docker setup, and version history. On macOS, use \`brew install --cask wesleyel/tap/flowie\` (Stable only), or \`brew install --cask wesleyel/tap/flowie@rc\` (opt-in RC, follows the latest final or candidate). Homebrew owns updates to its installs. Nightly is separate and has no approved public packages as of the 1.3.1-rc.1 release.
- Import and export OPML, Markdown, plain text, and \`.flowie\` packages. Flowie's OPML keeps internal links and mirrors.
- Write inline \`$…$\` and display \`$$…$$\` LaTeX (KaTeX-compatible via RaTeX), with a live preview strip while editing and tolerant in-place error rendering. Starting with desktop 1.3.1-rc.1, choose KaTeX Classic (default), experimental STIX Two Math or verified Windows-local Cambria Math in Settings → Editor → Formula font; unsupported formulas fall back as a whole. See [font choices](${SITE.url}/guide/usage/#fonts-and-formula-rendering).
- Embed live paginated \`{{query …}}\` search blocks via \`/query\`, save reusable subtree templates with custom \`/\` abbreviations and date/time expansion (\`/templates\`, \`is:template\`), and jot thoughts anywhere on desktop via Global Quick Capture (\`⌘⇧Space\` / \`Ctrl+Shift+Space\`, \`flowie --capture\`).
- Connect AI assistants over stdio (\`flowie mcp\`) or HTTP in Settings → Agent. Since Flowie 1.3.0 there are six MCP tools. Use \`read\` for searches and favorites and \`write\` for edits you can undo together. See the [MCP guide](${SITE.url}/guide/mcp/).
- Customize keyboard shortcuts and mouse side buttons. Use Go to (\`⌘K\`), Command Palette (\`⌘⇧K\`), or type \`/\` for commands.
- Resize outline text on macOS with ⌘=, ⌘- and ⌘0 (reset). On Windows and Linux use Ctrl+=, Ctrl+- and Ctrl+0, or hold Ctrl and turn the mouse wheel over the active outline. See Settings → Appearance → Outline size for your current shortcuts.

## Documentation (English & 简体中文)

- [Documentation Overview](${SITE.url}/docs/) · [中文文档总览](${SITE.url}/zh-cn/docs/)
- [Install & Update](${SITE.url}/guide/installing/) · [安装与更新](${SITE.url}/zh-cn/guide/installing/)
- [Getting Started & Tutorial](${SITE.url}/guide/getting-started/) · [快速上手](${SITE.url}/zh-cn/guide/getting-started/)
- [Using Flowie](${SITE.url}/guide/usage/) · [编辑、搜索与数据管理](${SITE.url}/zh-cn/guide/usage/)
- [Shortcuts & Syntax Cheat Sheet](${SITE.url}/guide/cheatsheet/) · [快捷键与语法速查表](${SITE.url}/zh-cn/guide/cheatsheet/)
- [Sync & Self-Hosting](${SITE.url}/guide/sync/) · [多端同步与 Docker 自建](${SITE.url}/zh-cn/guide/sync/)
- [AI Assistants (MCP)](${SITE.url}/guide/mcp/) · [连接 AI 助手 (MCP)](${SITE.url}/zh-cn/guide/mcp/)
- [Building from Source](${SITE.url}/dev/building/) · [从源码编译](${SITE.url}/zh-cn/dev/building/)
- [Performance Architecture](${SITE.url}/dev/architecture/) · [性能架构](${SITE.url}/zh-cn/dev/architecture/)
- [Benchmarks](${SITE.url}/dev/performance/) · [性能基准测试](${SITE.url}/zh-cn/dev/performance/)
- [Translating Flowie](${SITE.url}/dev/translations/) · [界面本地化与翻译](${SITE.url}/zh-cn/dev/translations/)
- [Contributing](${SITE.url}/dev/contributing/) · [贡献指南](${SITE.url}/zh-cn/dev/contributing/)

## Website & Feeds

- [Home](${SITE.url}/) · [中文首页](${SITE.url}/zh-cn/)
- [Engineering Blog](${SITE.url}/blog/) · [技术博客](${SITE.url}/zh-cn/blog/)
- [Downloads](${SITE.url}/download/) · [下载中心](${SITE.url}/zh-cn/download/)
- [Changelog](${SITE.url}/changelog/) · [更新日志](${SITE.url}/zh-cn/changelog/)
- [Public Roadmap](${SITE.url}/roadmap/) · [公开路线图](${SITE.url}/zh-cn/roadmap/)
- [Community Discussions](${SITE.url}/discussions/) · [社区讨论区](${SITE.url}/zh-cn/discussions/)
- [Blog RSS (EN)](${SITE.url}/blog/rss.xml) · [博客 RSS (中文)](${SITE.url}/zh-cn/blog/rss.xml)
- [Changelog RSS (EN)](${SITE.url}/rss.xml) · [更新日志 RSS (中文)](${SITE.url}/zh-cn/rss.xml)
- [Alternatives](${SITE.url}/alternatives/)
- [Privacy Policy](${SITE.url}/privacy/) · [Terms of Use](${SITE.url}/terms/)

## Community & Repository

- [Source code](${SITE.githubUrl}) (Rust, GPL-3.0-or-later)
- [Discussions](${SITE.discussionsUrl})
- [Docker package](${SITE.ghcrUrl})
- [Issues](${SITE.githubUrl}/issues)
`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
