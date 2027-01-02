import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { handleDiscussionsRequest } from './functions/api/discussions.js';

function localDiscussionsApiPlugin() {
  return {
    name: 'flowie-local-discussions-api',
    configureServer(server) {
      const envCandidates = [
        resolve('.env'),
        process.env.FLOWIE_ENV_FILE ? resolve(process.env.FLOWIE_ENV_FILE) : null,
        process.env.FLOWIE_REPO ? resolve(process.env.FLOWIE_REPO, '.env') : null,
      ].filter(Boolean);
      for (const p of envCandidates) {
        if (existsSync(p)) {
          try {
            process.loadEnvFile(p);
            break;
          } catch {}
        }
      }
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/discussions')) return next();
        const fullUrl = new URL(req.url, 'http://localhost:4321');
        const webReq = new Request(fullUrl.toString(), { method: req.method || 'GET' });
        const webRes = await handleDiscussionsRequest(webReq, process.env);
        res.statusCode = webRes.status;
        webRes.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(Buffer.from(await webRes.arrayBuffer()));
      });
    },
  };
}

export default defineConfig({
  site: 'https://flowie.org',
  trailingSlash: 'always',
  markdown: {
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
    },
  },
  vite: {
    plugins: [localDiscussionsApiPlugin()],
  },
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
          href: 'https://flowie.org/discussions/',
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
            type: 'application/rss+xml',
            title: 'Flowie Engineering Blog (EN)',
            href: 'https://flowie.org/blog/rss.xml',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'alternate',
            type: 'application/rss+xml',
            title: 'Flowie 技术博客 (中文)',
            href: 'https://flowie.org/zh-cn/blog/rss.xml',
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
              label: 'Install & Update',
              translations: { 'zh-CN': '安装与更新' },
              slug: 'guide/installing',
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
              translations: { 'zh-CN': '从源码编译' },
              slug: 'dev/building',
            },
            {
              label: 'Performance Architecture',
              translations: { 'zh-CN': '性能架构' },
              slug: 'dev/architecture',
            },
            {
              label: 'Benchmarks',
              translations: { 'zh-CN': '性能基准测试' },
              slug: 'dev/performance',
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
