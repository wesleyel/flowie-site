import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '../../data/site';
import { loadChangelog } from '../../lib/changelog';

export async function GET(context: APIContext) {
  const releases = loadChangelog('zh');
  return rss({
    title: 'Flowie — 更新日志',
    description: 'Flowie（本地优先、键盘优先大纲笔记）版本更新记录。',
    site: context.site ?? SITE.url,
    customData: '<language>zh-CN</language>',
    items: releases.map((r) => ({
      title: `Flowie v${r.version}`,
      pubDate: r.date ? new Date(`${r.date}T00:00:00Z`) : new Date(),
      link: `${SITE.url}/zh-cn/changelog/#${r.anchor}`,
      content: r.fullHtml,
    })),
  });
}
