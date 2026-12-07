import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { LocaleKey } from '../data/site';

export interface RoadmapSubtask {
  title: string;
  done: boolean;
  tags: string[];
  added: string;
  doneAt: string;
}

export interface RoadmapTask {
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
  website: { zh: '官网与文档', en: 'Website & Docs' },
  arch: { zh: '架构', en: 'Architecture' },
};

function parseTaskLine(raw: string) {
  const done = raw.startsWith('x ');
  let body = raw.slice(2).trim();

  let added = '';
  let doneAt = '';
  let horizon: 'now' | 'later' = 'later';
  let scope = 'general';
  const tags: string[] = [];

  body = body
    .replace(/@added\((\d{4}-\d{2}-\d{2})\)/g, (_, d) => {
      added = d;
      return '';
    })
    .replace(/@done\((\d{4}-\d{2}-\d{2})\)/g, (_, d) => {
      doneAt = d;
      return '';
    })
    .replace(/@(now|later)\b/g, (_, h) => {
      horizon = h === 'now' ? 'now' : 'later';
      return '';
    })
    .replace(/(?:^|\s)\+([A-Za-z0-9_-]+)/g, (_, s) => {
      scope = s;
      return '';
    })
    .replace(/(?:^|\s)#([A-Za-z0-9_-]+)/g, (_, t) => {
      if (t !== 'manual') tags.push(t);
      return '';
    })
    .replace(/\s+/g, ' ')
    .trim();

  return { title: body, done, scope, tags, horizon, added, doneAt };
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
    const isItem = trimmed.startsWith('- ') || trimmed.startsWith('x ');

    if (indent === 0 && isItem) {
      const parsed = parseTaskLine(trimmed);
      if (parsed.title.startsWith('[废弃]')) {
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
    } else if (current && indent === 2 && isItem) {
      const sub = parseTaskLine(trimmed);
      current.subtasks.push({
        title: sub.title,
        done: sub.done,
        tags: sub.tags,
        added: sub.added,
        doneAt: sub.doneAt,
      });
    } else if (current && indent === 2 && !isItem) {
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
