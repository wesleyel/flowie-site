import { getCollection, type CollectionEntry } from 'astro:content';
import type { LocaleKey } from '../data/site';

export type BlogEntry = CollectionEntry<'blog'>;

export interface ResolvedBlogPost {
  slugId: string;
  entry: BlogEntry;
  readingMinutes: number;
  isFallback: boolean;
  hasTranslation: boolean;
}

function estimateReadingMinutes(markdown: string): number {
  const clean = markdown
    .replace(/```[\s\S]*?```/g, (block) => ' '.repeat(Math.ceil(block.length * 0.35)))
    .replace(/<[^>]+>/g, ' ');
  const cjk = (clean.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) || []).length;
  const latinWords = (clean.replace(/[\u4e00-\u9fff\u3040-\u30ff]/g, ' ').match(/[A-Za-z0-9_'-]+/g) || []).length;
  return Math.max(3, Math.round(cjk / 420 + latinWords / 210));
}

export async function getBlogGroups(): Promise<Map<string, Partial<Record<LocaleKey, BlogEntry>>>> {
  const all = await getCollection('blog', ({ data }) => !data.draft);
  const groups = new Map<string, Partial<Record<LocaleKey, BlogEntry>>>();
  for (const entry of all) {
    const group = groups.get(entry.data.slugId) ?? {};
    group[entry.data.lang] = entry;
    groups.set(entry.data.slugId, group);
  }
  return groups;
}

export async function listPostsForLocale(locale: LocaleKey): Promise<ResolvedBlogPost[]> {
  const groups = await getBlogGroups();
  const other: LocaleKey = locale === 'zh' ? 'en' : 'zh';
  const list: ResolvedBlogPost[] = [];

  for (const [slugId, pair] of groups.entries()) {
    const native = pair[locale];
    const fallback = pair[other];
    const entry = native ?? fallback;
    if (!entry) continue;
    list.push({
      slugId,
      entry,
      readingMinutes: entry.data.readingMinutes ?? estimateReadingMinutes(entry.body ?? ''),
      isFallback: !native,
      hasTranslation: Boolean(pair.en && pair.zh),
    });
  }

  list.sort((a, b) => b.entry.data.pubDate.getTime() - a.entry.data.pubDate.getTime());
  return list;
}

export async function getAllBlogSlugs(): Promise<string[]> {
  const groups = await getBlogGroups();
  return [...groups.keys()];
}

export async function resolveBlogPost(slugId: string, locale: LocaleKey): Promise<ResolvedBlogPost | null> {
  const groups = await getBlogGroups();
  const pair = groups.get(slugId);
  if (!pair) return null;
  const other: LocaleKey = locale === 'zh' ? 'en' : 'zh';
  const native = pair[locale];
  const entry = native ?? pair[other];
  if (!entry) return null;
  return {
    slugId,
    entry,
    readingMinutes: entry.data.readingMinutes ?? estimateReadingMinutes(entry.body ?? ''),
    isFallback: !native,
    hasTranslation: Boolean(pair.en && pair.zh),
  };
}

export function formatPostDate(date: Date, locale: LocaleKey): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (locale === 'zh') return `${y}-${m}-${d}`;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
