export type LocaleKey = 'en' | 'zh';

export const SITE = {
  url: 'https://flowie.org',
  appStoreUrl: 'https://apps.apple.com/app/id6835913837',
  appStoreUrlZh: 'https://apps.apple.com/cn/app/id6835913837',
  githubUrl: 'https://github.com/wesleyel/flowie',
  githubRepo: 'wesleyel/flowie',
  discussionsUrl: 'https://github.com/wesleyel/flowie/discussions',
  ghcrUrl: 'https://github.com/wesleyel/flowie/pkgs/container/flowie-server',
  email: 'wesleyel@icloud.com',
  copyright: '© 2026 Wesley Yang',
} as const;

export function appStoreUrl(locale: LocaleKey): string {
  return locale === 'zh' ? SITE.appStoreUrlZh : SITE.appStoreUrl;
}

export function localePrefix(locale: LocaleKey): string {
  return locale === 'zh' ? '/zh-cn' : '';
}

export function localizedPath(locale: LocaleKey, path: string): string {
  if (/^(https?:|mailto:|#)/.test(path)) return path;
  if (path === '/app/' || path.startsWith('/app/')) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === 'en') return clean;
  return clean === '/' ? '/zh-cn/' : `/zh-cn${clean}`;
}

export const I18N = {
  en: {
    lang: 'en',
    shot: 'en-US',
    name: 'Flowie',
    siteTitle: 'Flowie — Keyboard-first outliner for thinking in lists',
    tagline:
      'A fast, keyboard-first outliner for thinking in lists — local-first, native Rust on GPUI, and under your control.',
    download: 'Downloads',
    shot_alt: 'An outline in Flowie with headings, to-dos and math',
    phone_alt: 'Flowie on iPhone',
    pad_alt: 'Flowie on iPad',
    privacy: 'Privacy Policy',
    terms: 'Terms of Use',
    support: 'Support',
    nav_features: 'Features',
    nav_platforms: 'Platforms',
    nav_docs: 'Docs',
    nav_blog: 'Blog',
    nav_changelog: 'Changelog',
    nav_roadmap: 'Roadmap',
    nav_community: 'Discussions',
    nav_download: 'Download',
    nav_web: 'Web App',
    star: 'Star',
    star_label: 'Star Flowie on GitHub',
    hero_badge: 'Open source · GPL-3.0 · Local-first',
    headline: 'Think in outlines.<br>Stay in control.',
    try_web: 'Try in browser',
    download_free: 'Download',
    read_docs: 'Read docs',
    store_pre: 'Download on the',
    store_label: 'Get Flowie for Mac, iPhone, and iPad on the App Store',
    why_eyebrow: 'Why Flowie',
    why_title: 'Built for speed, clarity, and ownership.',
    why_lede:
      'Local SQLite storage, GPU-rendered outlining, native LaTeX, and self-hosted sync — without accounts or lock-in.',
    why_items: [
      {
        icon: 'zap',
        title: 'Instant at scale',
        text: 'Drawn on the GPU with GPUI; only visible rows render so massive outlines stay responsive.',
      },
      {
        icon: 'lock',
        title: 'Local-first SQLite',
        text: 'Your notes, images, and undo history stay on your device. No account, no hosted cloud, no tracking.',
      },
      {
        icon: 'link',
        title: 'Connected thinking',
        text: 'Every bullet is a page. Link with <code>[[</code>, track backlinks, mirror bullets live, and write daily journals.',
      },
      {
        icon: 'sync',
        title: 'Self-hosted Docker sync',
        text: 'Keep devices in step with <code>flowie-server</code> from GitHub Container Registry, with field-level offline merging.',
      },
    ],
    platforms_eyebrow: 'Platforms',
    platforms_title: 'One outline, everywhere you work.',
    platforms_lede:
      'One-time Universal Purchase with iCloud sync across Mac, iPhone, and iPad on the App Store, alongside free GPL-3.0 open-source desktop, browser, and Docker builds.',
    store: 'App Store',
    stable: 'Open source',
    preview: 'Preview',
    container: 'GHCR',
    brew_note: 'On macOS, install via Homebrew:',
    store_note_badge: 'Universal Purchase',
    store_note_title: 'Mac, iPhone & iPad on the App Store',
    store_note_text:
      'One-time purchase (no subscription) for Mac, iPhone, and iPad, with iCloud sync and automatic updates.',
    features_eyebrow: 'Features',
    features_title: 'Everything an outline needs. Nothing in the way.',
    docs_eyebrow: 'Documentation & Community',
    docs_title: 'Ready in a minute. Documented end to end.',
    docs_lede:
      'Searchable bilingual manuals, keyboard cheat sheets, self-hosted sync guides, and community discussions — all in one place.',
    docs_cards: [
      {
        title: 'Quick start & cheat sheet',
        text: 'Five-minute walkthrough, cross-platform shortcuts, inline markup, LaTeX math, and search filters.',
        link_text: 'Open user guide',
        url: '/guide/getting-started/',
      },
      {
        title: 'Self-hosted Docker sync',
        text: 'Pull <code>ghcr.io/wesleyel/flowie-server</code>, issue device tokens, and sync desktop & browser clients over HTTPS.',
        link_text: 'Read sync guide',
        url: '/guide/sync/',
      },
      {
        title: 'AI assistants (MCP)',
        text: 'Enable the built-in MCP server in Settings → Agent so Claude or Cursor can read and edit live.',
        link_text: 'Read MCP guide',
        url: '/guide/mcp/',
      },
      {
        title: 'Roadmap & Discussions',
        text: 'See what is in progress and planned next, discuss ideas with the community, or follow releases via RSS.',
        link_text: 'Explore roadmap',
        url: '/roadmap/',
      },
    ],
    snippets_title: 'Quick commands',
    snippets: [
      {
        label: 'macOS (Homebrew Stable)',
        code: 'brew install --cask wesleyel/tap/flowie\nbrew upgrade --cask wesleyel/tap/flowie',
      },
      {
        label: 'Self-hosted sync (Docker / GHCR)',
        code: 'docker compose up -d\ndocker compose exec flowie-server flowie-server token add laptop',
      },
      {
        label: 'Run from source',
        code: 'git clone https://github.com/wesleyel/flowie.git && cd flowie\ncargo run -p flowie-app',
      },
    ],
    faq_eyebrow: 'Support & FAQ',
    cta_title: 'Start your outline.',
    cta_lede: 'Free, local-first, and open source under the GPL-3.0.',
    footer_blurb: 'A keyboard-first outliner for every device. Open source under the GPL-3.0.',
    footer_product: 'Product',
    footer_get: 'Download',
    footer_resources: 'Documentation',
    footer_legal: 'Community & Legal',
    github_releases: 'GitHub Releases',
    docker_ghcr: 'Docker (GHCR)',
    web_app: 'Browser app (preview)',
    app_store: 'App Store (Mac, iPhone & iPad)',
    alternatives: 'Compare with other outliners',
    docs_hub: 'Documentation hub',
    blog: 'Engineering blog',
    cheatsheet: 'Shortcuts cheat sheet',
    sync_guide: 'Sync & Docker',
    mcp_guide: 'Connect an AI (MCP)',
    changelog: 'Changelog & RSS',
    discussions: 'GitHub Discussions',
    trademark:
      'Apple, the Apple logo, iPhone, iPad, iCloud, Mac and App Store are trademarks of Apple Inc., registered in the U.S. and other countries.',
  },
  zh: {
    lang: 'zh-CN',
    shot: 'zh-Hans',
    name: 'Flowie 大纲笔记',
    siteTitle: 'Flowie — 键盘优先的本地大纲笔记',
    tagline: '键盘优先的快速大纲笔记——本地优先、原生 Rust 与 GPUI 驱动，完全由你掌控。',
    download: '下载客户端',
    shot_alt: 'Flowie 中带有标题、待办和公式的大纲',
    phone_alt: 'iPhone 上的 Flowie',
    pad_alt: 'iPad 上的 Flowie',
    privacy: '隐私政策',
    terms: '使用条款',
    support: '支持',
    nav_features: '功能',
    nav_platforms: '平台',
    nav_docs: '文档',
    nav_blog: '博客',
    nav_changelog: '更新日志',
    nav_roadmap: '路线图',
    nav_community: '讨论区',
    nav_download: '下载',
    nav_web: '网页版',
    star: 'Star',
    star_label: '在 GitHub 上为 Flowie 点 Star',
    hero_badge: '开源免费 · GPL-3.0 · 本地优先',
    headline: '用大纲思考。<br>完全由你掌控。',
    try_web: '在浏览器体验',
    download_free: '下载客户端',
    read_docs: '查阅手册',
    store_pre: '前往',
    store_label: '在 App Store 获取 Mac、iPhone 与 iPad 版 Flowie',
    why_eyebrow: '为什么选择 Flowie',
    why_title: '为速度、清晰与数据自主而生。',
    why_lede: '本地 SQLite 存储、GPU 原生绘制、实时 LaTeX 公式与 Docker 自建同步——无需账号，没有绑定。',
    why_items: [
      {
        icon: 'zap',
        title: '上万条目依然瞬时响应',
        text: '基于 GPUI 在 GPU 上绘制，只渲染屏幕可见行，超大规模大纲依然流畅跟手。',
      },
      {
        icon: 'lock',
        title: '本地优先 SQLite',
        text: '笔记、图片和撤销记录都保存在你的设备上。无账号、无托管云、无任何追踪。',
      },
      {
        icon: 'link',
        title: '连接与镜像想法',
        text: '每个条目都是独立页面。支持 <code>[[</code> 双向链接、反向链接、实时镜像与每日日记。',
      },
      {
        icon: 'sync',
        title: 'Docker 自建同步',
        text: '通过 GitHub Container Registry 发布的 <code>flowie-server</code> 镜像同步多端，支持离线按字段合并。',
      },
    ],
    platforms_eyebrow: '全平台',
    platforms_title: '一份大纲，随处可用。',
    platforms_lede: 'App Store 通用版一次购买可在 Mac、iPhone 与 iPad 上使用（含 iCloud 同步），同时提供免费开源的桌面端、网页版与 Docker 同步服务端。',
    store: 'App Store',
    stable: '开源版',
    preview: '预览版',
    container: 'GHCR 镜像',
    brew_note: '在 macOS 上，也可以通过 Homebrew 安装：',
    store_note_badge: '通用买断',
    store_note_title: 'App Store 版（Mac · iPhone · iPad）',
    store_note_text: '一次买断（无订阅），同时可在 Mac、iPhone 与 iPad 上使用，包含 iCloud 同步与自动更新。',
    features_eyebrow: '功能',
    features_title: '大纲需要的都在这里，多余的都不在。',
    docs_eyebrow: '文档与社区',
    docs_title: '一分钟上手，全链路可检索手册。',
    docs_lede: '内置全文搜索的双语手册、快捷键一页速查表、Docker 自建同步指南与社区问答，一站配齐。',
    docs_cards: [
      {
        title: '快速上手与速查表',
        text: '五分钟导览、全平台快捷键对照、行内标记、LaTeX 公式与搜索过滤语法。',
        link_text: '阅读使用指南',
        url: '/guide/getting-started/',
      },
      {
        title: 'Docker 自建同步',
        text: '拉取 <code>ghcr.io/wesleyel/flowie-server</code> 镜像，签发设备令牌，通过 HTTPS 同步桌面与网页端。',
        link_text: '阅读同步指南',
        url: '/guide/sync/',
      },
      {
        title: '连接 AI 助手 (MCP)',
        text: '在「设置 → Agent」开启内置 MCP 服务，让 Claude 或 Cursor 安全读写大纲并支持单步撤销。',
        link_text: '阅读 MCP 指南',
        url: '/guide/mcp/',
      },
      {
        title: '路线图与讨论区',
        text: '查看正在推进的开发计划，在讨论区交流想法与建议，或通过 RSS 订阅更新。',
        link_text: '查看路线图',
        url: '/roadmap/',
      },
    ],
    snippets_title: '常用命令',
    snippets: [
      {
        label: 'macOS (Homebrew 正式版)',
        code: 'brew install --cask wesleyel/tap/flowie\nbrew upgrade --cask wesleyel/tap/flowie',
      },
      {
        label: '自建同步服务 (Docker / GHCR)',
        code: 'docker compose up -d\ndocker compose exec flowie-server flowie-server token add laptop',
      },
      {
        label: '从源码运行',
        code: 'git clone https://github.com/wesleyel/flowie.git && cd flowie\ncargo run -p flowie-app',
      },
    ],
    faq_eyebrow: '支持与常见问题',
    cta_title: '开始你的大纲。',
    cta_lede: '免费、本地优先，以 GPL-3.0 协议开源。',
    footer_blurb: '面向全设备的键盘优先大纲笔记。以 GPL-3.0 协议开源。',
    footer_product: '产品',
    footer_get: '获取',
    footer_resources: '文档手册',
    footer_legal: '社区与条款',
    github_releases: 'GitHub Releases',
    docker_ghcr: 'Docker 镜像 (GHCR)',
    web_app: '浏览器版（预览）',
    app_store: 'App Store (Mac、iPhone 与 iPad)',
    alternatives: '与其他大纲工具对比',
    docs_hub: '文档总览',
    blog: '技术博客',
    cheatsheet: '快捷键与语法速查表',
    sync_guide: '多端同步与 Docker',
    mcp_guide: '连接 AI 助手 (MCP)',
    changelog: '更新日志与 RSS',
    discussions: 'GitHub 讨论区',
    trademark:
      'Apple、Apple 标志、iPhone、iPad、iCloud、Mac 和 App Store 是 Apple Inc. 在美国及其他国家和地区注册的商标。',
  },
} as const;

export const PLATFORMS = [
  {
    icon: 'laptop',
    kind: 'store' as const,
    url: '/download/#macos',
    en: { name: 'macOS', req: 'macOS 13+, Apple silicon & Intel (iCloud sync on App Store).', how: 'App Store · Homebrew' },
    zh: { name: 'macOS', req: 'macOS 13+，支持 Apple 芯片与 Intel（App Store 版含 iCloud 同步）。', how: 'App Store · Homebrew' },
  },
  {
    icon: 'smartphone',
    kind: 'store' as const,
    url: SITE.appStoreUrl,
    en: { name: 'iPhone & iPad', req: 'iOS & iPadOS 26 or later, with iCloud sync.', how: 'App Store' },
    zh: { name: 'iPhone 与 iPad', req: 'iOS 与 iPadOS 26 或更高版本，支持 iCloud 同步。', how: 'App Store' },
  },
  {
    icon: 'globe',
    kind: 'preview' as const,
    url: '/app/',
    en: { name: 'Web', req: 'Runs in your browser with local OPFS & offline PWA.', how: 'Open in browser' },
    zh: { name: '网页版', req: '直接在浏览器运行，基于本地 OPFS 存储并支持离线 PWA。', how: '在浏览器中打开' },
  },
  {
    icon: 'monitor',
    kind: 'preview' as const,
    url: '/download/#windows',
    en: { name: 'Windows', req: 'Windows 10 or 11, x64.', how: 'GitHub Releases' },
    zh: { name: 'Windows', req: 'Windows 10 或 11，x64。', how: 'GitHub Releases' },
  },
  {
    icon: 'terminal',
    kind: 'preview' as const,
    url: '/download/#linux',
    en: { name: 'Linux', req: 'x86_64, glibc 2.35+ (AppImage & tar.gz).', how: 'GitHub Releases' },
    zh: { name: 'Linux', req: 'x86_64，glibc 2.35 及更新（AppImage 与 tar.gz）。', how: 'GitHub Releases' },
  },
  {
    icon: 'box',
    kind: 'container' as const,
    url: '/download/#docker',
    en: { name: 'Sync Server', req: 'Self-hosted flowie-server (linux/amd64 & arm64).', how: 'Docker (GHCR)' },
    zh: { name: '同步服务端', req: '自建 flowie-server（linux/amd64 与 arm64）。', how: 'Docker (GHCR)' },
  },
];

export const FEATURES = [
  {
    icon: 'write',
    size: 'wide',
    shot: '01-outline',
    en: {
      title: 'Every bullet is a page',
      text: 'Zoom in to focus on one idea, zoom out for the big picture. Headings, to-dos, quotes, code blocks and images.',
    },
    zh: {
      title: '每个条目都是一页',
      text: '进入一个条目专注细节，退出来纵览全局。支持标题、待办、引用、代码块和图片。',
    },
  },
  {
    icon: 'keyboard',
    size: 'wide',
    shot: '02-quick-open',
    en: {
      title: 'Jump anywhere with ⌘K',
      text: 'Open any page or run any command via <code>⌘⇧K</code> without touching the mouse. Every action is a shortcut or a <code>/</code> away.',
    },
    zh: {
      title: '⌘K 直达任意页面与命令',
      text: '不碰鼠标即可跳转任意页面，或按 <code>⌘⇧K</code> 调出命令面板。所有操作都有快捷键，也能输入 <code>/</code> 触发。',
    },
  },
  {
    icon: 'sync',
    size: 'full',
    shot: undefined,
    en: {
      title: 'iCloud or self-hosted Docker sync',
      text: 'Sync across Mac, iPhone, and iPad through iCloud in the App Store edition (one-time Universal Purchase), or run your own <code>flowie-server</code> container (<code>ghcr.io/wesleyel/flowie-server</code>) across desktop and web with field-by-field offline merging.',
    },
    zh: {
      title: 'iCloud 与自建 Docker 同步',
      text: 'App Store 通用版（一次买断）可通过 iCloud 在 Mac、iPhone 与 iPad 间同步；也可自行运行 <code>flowie-server</code> Docker 镜像（<code>ghcr.io/wesleyel/flowie-server</code>）同步桌面端与网页版，支持离线按字段合并。',
    },
  },
  {
    icon: 'math',
    size: undefined,
    shot: undefined,
    en: {
      title: 'Math, natively',
      text: 'Inline <code>$…$</code> and display <code>$$…$$</code> LaTeX, rendered inline on the GPU and expanded only at the cursor.',
    },
    zh: {
      title: '原生数学公式',
      text: '行内 <code>$…$</code> 与独立 <code>$$…$$</code> LaTeX 公式原位渲染，仅在光标移入时展开源码。',
    },
  },
  {
    icon: 'link',
    size: undefined,
    shot: undefined,
    en: {
      title: 'Links, mirrors & templates',
      text: '<code>[[</code> links with grouped backlinks, live mirrors across pages, and reusable <code>/</code> templates.',
    },
    zh: {
      title: '链接、镜像与模板',
      text: '<code>[[</code> 双向链接与分组反链、跨页实时同步镜像，以及支持日期变量的 <code>/</code> 模板。',
    },
  },
  {
    icon: 'calendar',
    size: undefined,
    shot: undefined,
    en: {
      title: 'Journal and calendar',
      text: 'A daily page with <code>⌘⇧T</code> and a visual calendar connecting dated notes and tasks.',
    },
    zh: {
      title: '日记与日历',
      text: '按 <code>⌘⇧T</code> 直达今日日记，配合月份日历串联每天的想法与待办。',
    },
  },
  {
    icon: 'search',
    size: undefined,
    shot: undefined,
    en: {
      title: 'Search & live queries',
      text: 'Filter by tags, to-dos, dates, or embed live <code>{{query …}}</code> views right inside any bullet.',
    },
    zh: {
      title: '搜索与动态查询',
      text: '按标签、待办、日期瞬时筛选，或用 <code>{{query …}}</code> 在条目内嵌入实时动态列表。',
    },
  },
  {
    icon: 'lock',
    size: undefined,
    shot: undefined,
    en: {
      title: 'Private by default',
      text: 'No account and no tracking. Export Markdown, OPML, plain text, or <code>.flowie</code> packages any time.',
    },
    zh: {
      title: '默认私密',
      text: '无需账号，没有追踪。随时导出 Markdown、OPML、纯文本或 <code>.flowie</code> 分享包。',
    },
  },
  {
    icon: 'plug',
    size: undefined,
    shot: undefined,
    en: {
      title: 'Bring your AI',
      text: 'Connect Claude or Cursor over MCP with read/write controls and one-step <code>⌘Z</code> undo.',
    },
    zh: {
      title: '接入 AI 助手',
      text: '通过内置 MCP 连接 Claude 或 Cursor，读写权限可控且每次修改均可单步撤销。',
    },
  },
];

export const SUPPORT = {
  en: {
    heading: 'Support & FAQ',
    intro:
      'Ask questions or share ideas in <a href="https://github.com/wesleyel/flowie/discussions">GitHub Discussions</a>, or report bugs on <a href="https://github.com/wesleyel/flowie/issues">GitHub Issues</a>. Inside Flowie, <b>Help → Send Feedback…</b> pre-fills your version and OS.',
    faq: [
      {
        q: 'What is Flowie?',
        a: 'A fast, keyboard-first outliner written in Rust on GPUI. Zoom into any bullet, link or mirror it elsewhere, keep a daily journal, and write LaTeX math (<code>$…$</code>, <code>$$…$$</code>) right in your notes.',
      },
      {
        q: 'Which platforms does Flowie run on?',
        a: 'Mac, iPhone, and iPad on the <a href="https://apps.apple.com/app/id6835913837">App Store</a> (one-time Universal Purchase with iCloud sync), open-source macOS builds via Homebrew/GitHub, previews for Windows, Linux and the <a href="/app/">browser</a>, plus a Docker image for self-hosted sync. See the <a href="/download/">downloads page</a>.',
      },
      {
        q: 'Where are my notes, and how do I back them up?',
        a: 'In a local SQLite database (OPFS in the browser), with images in a folder beside it; <a href="/guide/usage/#where-data-lives">see exact paths</a>. Back up both, or export Markdown, OPML, plain text or a <code>.flowie</code> package from <b>File</b>. Deleted bullets stay in <b>File → Trash</b> for 30 days.',
      },
      {
        q: 'Can I sync across devices?',
        a: 'Yes. The App Store edition syncs automatically across Mac, iPhone, and iPad through your private iCloud database; open-source desktop and browser builds sync through a <a href="/guide/sync/">Flowie server you run yourself</a>. Flowie works offline either way.',
      },
      {
        q: 'Can I bring my notes from another outliner?',
        a: 'Yes. Export them as OPML or Markdown, then use <b>File → Import…</b>.',
      },
      {
        q: 'Is Flowie right for me, or should I look at something else?',
        a: 'Flowie is a fast, local, keyboard-first outliner. If you want more, try <a href="https://tana.inc">Tana</a> for structured data with supertags, <a href="https://logseq.com">Logseq</a> for Markdown-file notes with a knowledge graph, <a href="https://mubu.com">幕布 (Mubu)</a> for outlines that turn into mind maps, or <a href="https://dynalist.io">Dynalist</a> for a hosted outliner. <a href="/alternatives/">See how they compare</a>.',
      },
      {
        q: 'How do AI assistants connect?',
        a: 'Enable access in <b>Settings → Agent</b>, then follow the <a href="/guide/mcp/">MCP setup guide</a>.',
      },
      {
        q: 'Is Flowie free and open source?',
        a: 'Yes, under the GPL-3.0-or-later — get it free from <a href="/download/">Downloads</a>, Homebrew (<code>brew install --cask wesleyel/tap/flowie</code>), the <a href="/app/">browser preview</a>, or <a href="/dev/building/">source</a>. On the <a href="https://apps.apple.com/app/id6835913837">App Store</a>, Flowie is a one-time Universal Purchase for Mac, iPhone, and iPad with iCloud sync.',
      },
    ],
  },
  zh: {
    heading: '支持与常见问题',
    intro:
      '使用交流或功能建议欢迎前往 <a href="https://github.com/wesleyel/flowie/discussions">GitHub 讨论区</a>，Bug 反馈请提交至 <a href="https://github.com/wesleyel/flowie/issues">GitHub Issues</a>。在应用内选择<b>「帮助 → 发送反馈…」</b>会自动附上版本与系统信息。',
    faq: [
      {
        q: 'Flowie 是什么？',
        a: '一款基于 Rust 和 GPUI 的键盘优先大纲笔记。每个条目都能点进去当独立页面用，支持双向链接、镜像条目、每日日记、模板与动态查询，还能原位渲染 LaTeX 公式（<code>$…$</code>、<code>$$…$$</code>）。',
      },
      {
        q: 'Flowie 支持哪些平台？',
        a: 'Mac、iPhone 与 iPad（<a href="https://apps.apple.com/cn/app/id6835913837">App Store</a> 通用买断版，内置 iCloud 同步），macOS 开源版（Homebrew / GitHub），Windows、Linux 和<a href="/app/">浏览器</a>预览版，以及用于自建同步的 Docker 镜像。详见<a href="/zh-cn/download/">下载页</a>。',
      },
      {
        q: '笔记保存在哪里？怎么备份？',
        a: '保存在本地 SQLite 数据库里（浏览器版在 OPFS 中），图片放在旁边的文件夹，<a href="/zh-cn/guide/usage/#本地数据保存位置">查看具体目录</a>。备份时两者一起复制，或在<b>「文件」</b>菜单导出 Markdown、OPML、纯文本或 <code>.flowie</code> 分享包。删除的条目会在<b>「文件 → 废纸篓」</b>保留 30 天。',
      },
      {
        q: '可以在不同设备间同步吗？',
        a: '可以。App Store 通用版通过你的私有 iCloud 数据库在 Mac、iPhone 与 iPad 间自动同步；开源桌面版和网页版通过<a href="/zh-cn/guide/sync/">自建的 Flowie 服务器</a>同步。两种方式都能离线使用。',
      },
      {
        q: '能从其他大纲工具迁移过来吗？',
        a: '可以。在原应用中导出 OPML 或 Markdown，然后在 Flowie 中选择<b>「文件 → 导入…」</b>。',
      },
      {
        q: 'Flowie 适合我吗？还有哪些类似工具？',
        a: 'Flowie 专注于快速、本地、键盘优先的大纲笔记。如果你需要其他特性，也可以看看：<a href="https://tana.inc">Tana</a>（超级标签结构化数据）、<a href="https://logseq.com">Logseq</a>（基于 Markdown 文件与知识图谱）、<a href="https://mubu.com">幕布</a>（一键转思维导图），或 <a href="https://dynalist.io">Dynalist</a>（在线云端大纲）。<a href="/zh-cn/alternatives/">查看详细对比</a>。',
      },
      {
        q: '如何连接 AI 助手？',
        a: '在<b>「设置 → Agent」</b>中开启访问权限，再按 <a href="/zh-cn/guide/mcp/">MCP 配置指南</a>接入即可。',
      },
      {
        q: 'Flowie 是免费开源的吗？',
        a: '是的，以 GPL-3.0-or-later 协议开源，可从<a href="/zh-cn/download/">下载页</a>、Homebrew（<code>brew install --cask wesleyel/tap/flowie</code>）、<a href="/app/">浏览器预览版</a>或<a href="/zh-cn/dev/building/">源码编译</a>免费使用。<a href="https://apps.apple.com/cn/app/id6835913837">App Store</a> 版为一次买断（无订阅，Mac、iPhone 与 iPad 通用），包含 iCloud 同步并支持后续开发。',
      },
    ],
  },
} as const;
