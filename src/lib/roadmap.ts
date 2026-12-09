import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { LocaleKey } from '../data/site';

export interface RoadmapSubtask {
  id?: number;
  title: string;
  done: boolean;
  tags: string[];
  added: string;
  doneAt: string;
}

export interface RoadmapTask {
  id?: number;
  title: string;
  done: boolean;
  scope: string;
  scopeLabel: string;
  tags: string[];
  horizon: 'now' | 'later';
  added: string;
  doneAt: string;
  summary: string;
  subtasks: RoadmapSubtask[];
}

const SCOPE_LABELS: Record<string, { en: string; zh: string }> = {
  editor: { zh: '大纲与编辑', en: 'Outlining & Editor' },
  nav: { zh: '导航与搜索', en: 'Navigation & Search' },
  keymap: { zh: '命令与快捷键', en: 'Commands & Shortcuts' },
  ui: { zh: '界面与主题', en: 'UI & Themes' },
  i18n: { zh: '多语言', en: 'Localization' },
  agent: { zh: 'Agent 与 MCP', en: 'AI & MCP' },
  platform: { zh: '平台与基础库', en: 'Platform & Crates' },
  perf: { zh: '性能与渲染', en: 'Performance' },
  sync: { zh: '同步与存储', en: 'Sync & Storage' },
  docs: { zh: '文档与基准', en: 'Docs & Benchmarks' },
  release: { zh: '发布与打包', en: 'Release & Packaging' },
  website: { zh: '官网与文档', en: 'Website & Docs' },
  arch: { zh: '架构', en: 'Architecture' },
};

function parseTaskPrefix(trimmed: string): { done: boolean; rest: string } | null {
  if (trimmed.startsWith('- [x] ') || trimmed.startsWith('- [X] ')) {
    return { done: true, rest: trimmed.slice(6).trim() };
  }
  if (trimmed.startsWith('- [ ] ')) {
    return { done: false, rest: trimmed.slice(6).trim() };
  }
  if (trimmed.startsWith('- ')) {
    return { done: false, rest: trimmed.slice(2).trim() };
  }
  if (trimmed.startsWith('x ')) {
    return { done: true, rest: trimmed.slice(2).trim() };
  }
  return null;
}

function parseTaskLine(done: boolean, rest: string) {
  const words = rest.split(/\s+/).filter(Boolean);

  let id: number | undefined;
  let added = '';
  let doneAt = '';
  let horizon: 'now' | 'later' = 'later';
  let scope = 'general';
  const tags: string[] = [];

  // Mirror `to` metadata parsing: strip trailing +scope, #tag, @now|@later, @added(...), @done(...), @id(...).
  while (words.length > 0) {
    const last = words[words.length - 1];

    if (last.startsWith('+') && last.length > 1) {
      scope = last.slice(1);
      words.pop();
      continue;
    }

    if (last.startsWith('#') && /^#[A-Za-z_.-][A-Za-z0-9_.-]*$/.test(last)) {
      const tag = last.slice(1);
      if (tag.toLowerCase() !== 'manual' && !tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
        tags.push(tag);
      }
      words.pop();
      continue;
    }

    const idMatch = last.match(/^@id\((\d+)\)$/);
    if (idMatch) {
      const parsedId = Number(idMatch[1]);
      if (parsedId > 0) id = parsedId;
      words.pop();
      continue;
    }

    const addedMatch = last.match(/^@added\((\d{4}-\d{2}-\d{2})\)$/);
    if (addedMatch) {
      added = addedMatch[1];
      words.pop();
      continue;
    }

    const doneMatch = last.match(/^@done\((\d{4}-\d{2}-\d{2})\)$/);
    if (doneMatch) {
      doneAt = doneMatch[1];
      words.pop();
      continue;
    }

    if (last === '@now' || last === '@later') {
      horizon = last === '@now' ? 'now' : 'later';
      words.pop();
      continue;
    }

    break;
  }

  tags.reverse();

  return {
    ...(id !== undefined ? { id } : {}),
    title: words.join(' '),
    done,
    scope,
    tags,
    horizon,
    added,
    doneAt,
  };
}

function cleanNoteLine(note: string): string {
  // Strip leading YYYY-MM-DD and internal Keypoint jargon if overly long, keeping concise context.
  let s = note.trim().replace(/^\d{4}-\d{2}-\d{2}\s+/, '');
  const whyMatch = s.match(/^Why:\s*(.+?)(?:\s*Keypoint:.*)?$/);
  if (whyMatch) {
    s = whyMatch[1].trim();
  }
  return s;
}

export function loadRoadmap(locale: LocaleKey) {
  const filePath = resolve(process.cwd(), '.upstream/todo.txt');
  if (!existsSync(filePath)) {
    return { active: [] as RoadmapTask[], planned: [] as RoadmapTask[], completed: [] as RoadmapTask[], scopes: [] as { id: string; label: string }[] };
  }

  const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);
  const tasks: RoadmapTask[] = [];
  let current: (RoadmapTask & { rawNotes: string[] }) | null = null;

  for (const line of lines) {
    if (!line.trim()) continue;
    const indent = line.match(/^(\s*)/)?.[1].length ?? 0;
    const trimmed = line.trim();

    if (tasks.length === 0 && current === null && (trimmed.startsWith('#') || trimmed.startsWith('//'))) {
      continue;
    }

    const item = parseTaskPrefix(trimmed);

    if (indent === 0 && item) {
      const parsed = parseTaskLine(item.done, item.rest);
      if (!parsed.title || parsed.title.startsWith('[废弃]')) {
        current = null;
        continue;
      }
      const labelPair = SCOPE_LABELS[parsed.scope] ?? { zh: parsed.scope, en: parsed.scope };
      current = {
        ...parsed,
        scopeLabel: locale === 'zh' ? labelPair.zh : labelPair.en,
        summary: '',
        rawNotes: [],
        subtasks: [],
      };
      tasks.push(current);
    } else if (current && indent === 2 && item) {
      const sub = parseTaskLine(item.done, item.rest);
      if (!sub.title) continue;
      current.subtasks.push({
        ...(sub.id !== undefined ? { id: sub.id } : {}),
        title: sub.title,
        done: sub.done,
        tags: sub.tags,
        added: sub.added,
        doneAt: sub.doneAt,
      });
    } else if (current && indent === 2 && !item) {
      current.rawNotes.push(cleanNoteLine(trimmed));
    }
  }

  for (const t of tasks) {
    const notes = (t as RoadmapTask & { rawNotes?: string[] }).rawNotes ?? [];
    if (notes.length > 0) {
      t.summary = notes[0];
    }
  }

  const active = tasks.filter((t) => !t.done && t.horizon === 'now');
  const planned = tasks.filter((t) => !t.done && t.horizon !== 'now');
  const completed = tasks
    .filter((t) => t.done)
    .sort((a, b) => (b.doneAt || b.added).localeCompare(a.doneAt || a.added));

  const seenScopes = new Map<string, string>();
  for (const t of tasks) {
    if (!seenScopes.has(t.scope)) {
      seenScopes.set(t.scope, t.scopeLabel);
    }
  }
  const scopes = Array.from(seenScopes.entries()).map(([id, label]) => ({ id, label }));

  return { active, planned, completed, scopes };
}
