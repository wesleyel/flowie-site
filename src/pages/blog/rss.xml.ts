import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { marked } from 'marked';
import { SITE } from '../../data/site';
import { listPostsForLocale } from '../../lib/blog';

export async function GET(context: APIContext) {
  const posts = await listPostsForLocale('en');
  return rss({
    title: 'Flowie — Engineering Blog',
    description:
      'Deep dives on Rust, GPUI viewport rendering, Fenwick virtual lists, native LaTeX math, and local-first CRDTs behind Flowie.',
    site: context.site ?? SITE.url,
    customData: '<language>en</language>',
    items: posts.map((p) => ({
      title: p.entry.data.title,
      description: p.entry.data.description,
      pubDate: p.entry.data.pubDate,
      link: `${SITE.url}/blog/${p.slugId}/`,
      categories: p.entry.data.tags,
      content: marked.parse(p.entry.body ?? '', { async: false }) as string,
    })),
  });
}
