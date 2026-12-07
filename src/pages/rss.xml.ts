import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '../data/site';
import { loadChangelog } from '../lib/changelog';

export async function GET(context: APIContext) {
  const releases = loadChangelog('en');
  return rss({
    title: 'Flowie — Changelog',
    description: 'Release notes and updates for Flowie, the local-first, keyboard-first outliner.',
    site: context.site ?? SITE.url,
    customData: '<language>en</language>',
    items: releases.map((r) => ({
      title: `Flowie v${r.version}`,
      pubDate: r.date ? new Date(`${r.date}T00:00:00Z`) : new Date(),
      link: `${SITE.url}/changelog/#${r.anchor}`,
      content: r.fullHtml,
    })),
  });
}
