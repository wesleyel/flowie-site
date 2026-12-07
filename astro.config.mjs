import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: 'https://flowie.org',
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: {
        en: 'Flowie Docs',
        'zh-CN': 'Flowie 文档',
      },
      logo: {
        src: './public/images/icon.png',
        alt: 'Flowie',
      },
      favicon: '/images/icon.png',
      defaultLocale: 'root',
      locales: {
        root: {
          label: 'English',
          lang: 'en',
        },
        'zh-cn': {
          label: '简体中文',
          lang: 'zh-CN',
        },
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/wesleyel/flowie',
        },
        {
          icon: 'comment',
          label: 'Discussions',
          href: 'https://github.com/wesleyel/flowie/discussions',
        },
        {
          icon: 'rss',
          label: 'RSS',
          href: 'https://flowie.org/rss.xml',
        },
      ],
      editLink: {
        baseUrl: 'https://github.com/wesleyel/flowie-site/edit/main/',
      },
      expressiveCode: {
        themes: ['github-dark', 'github-light'],
        defaultProps: {
          frame: 'none',
        },
        styleOverrides: {
          borderRadius: '12px',
          borderWidth: '1px',
          codePaddingBlock: '0.95rem',
          codePaddingInline: '1.15rem',
          codeFontSize: '0.875rem',
          codeLineHeight: '1.6',
        },
      },
      customCss: ['./src/styles/starlight-custom.css'],
      components: {
        SiteTitle: './src/components/StarlightSiteTitle.astro',
        Footer: './src/components/StarlightFooter.astro',
      },
      head: [
        {
          tag: 'link',
          attrs: {
            rel: 'alternate',
            type: 'application/rss+xml',
            title: 'Flowie Changelog (EN)',
            href: 'https://flowie.org/rss.xml',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'alternate',
            type: 'application/rss+xml',
            title: 'Flowie 更新日志 (中文)',
            href: 'https://flowie.org/zh-cn/rss.xml',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'alternate',
            type: 'text/markdown',
            title: 'Flowie for LLMs',
            href: 'https://flowie.org/llms.txt',
          },
        },
        {
          tag: 'script',
          attrs: {
            defer: true,
            src: 'https://cloud.umami.is/script.js',
            'data-website-id': '6cdcffa5-2c64-4a44-b744-982aace8c701',
          },
        },
      ],
      sidebar: [
        {
          label: 'User Guide',
          translations: { 'zh-CN': '使用指南' },
          items: [
            {
              label: 'Overview',
              translations: { 'zh-CN': '文档总览' },
              slug: 'docs',
            },
            {
              label: 'Getting Started & Tutorial',
              translations: { 'zh-CN': '快速上手与交互导览' },
              slug: 'guide/getting-started',
            },
            {
              label: 'Using Flowie',
              translations: { 'zh-CN': '编辑、搜索与数据管理' },
              slug: 'guide/usage',
            },
            {
              label: 'Shortcuts & Syntax Cheat Sheet',
              translations: { 'zh-CN': '快捷键与语法速查表' },
              slug: 'guide/cheatsheet',
            },
            {
              label: 'Sync & Self-Hosting',
              translations: { 'zh-CN': '多端同步与 Docker 自建' },
              slug: 'guide/sync',
            },
            {
              label: 'AI Assistants (MCP)',
              translations: { 'zh-CN': '连接 AI 助手 (MCP)' },
              slug: 'guide/mcp',
            },
          ],
        },
        {
          label: 'Build & Contribute',
          translations: { 'zh-CN': '编译与贡献' },
          items: [
            {
              label: 'Building from Source',
              translations: { 'zh-CN': '从源码编译与基准测试' },
              slug: 'dev/building',
            },
            {
              label: 'Translating Flowie',
              translations: { 'zh-CN': '界面本地化与翻译' },
              slug: 'dev/translations',
            },
            {
              label: 'Contributing',
              translations: { 'zh-CN': '贡献指南与许可协议' },
              slug: 'dev/contributing',
            },
          ],
        },
      ],
    }),
  ],
});
