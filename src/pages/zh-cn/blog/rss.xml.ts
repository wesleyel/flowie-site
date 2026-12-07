import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { marked } from 'marked';
import { SITE } from '../../../data/site';
import { listPostsForLocale } from '../../../lib/blog';

export async function GET(context: APIContext) {
  const posts = await listPostsForLocale('zh');
  return rss({
    title: 'Flowie — 技术博客',
    description: '关于 Flowie 底层架构的工程与设计手记：Rust、GPUI 视口渲染、树状数组虚拟列表、原位 LaTeX 公式与可移动树 CRDT 同步。',
    site: context.site ?? SITE.url,
    customData: '<language>zh-CN</language>',
    items: posts.map((p) => ({
      title: p.entry.data.title,
      description: p.entry.data.description,
      pubDate: p.entry.data.pubDate,
      link: `${SITE.url}/zh-cn/blog/${p.slugId}/`,
      categories: p.entry.data.tags,
      content: marked.parse(p.entry.body ?? '', { async: false }) as string,
    })),
  });
}
