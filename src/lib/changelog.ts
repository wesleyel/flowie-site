import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { marked } from 'marked';
import { SITE, type LocaleKey } from '../data/site';

export type ChangeKind = 'added' | 'changed' | 'fixed' | 'other';

export interface ChangelogGroup {
  kind: ChangeKind;
  label: string;
  html: string;
}

export interface ChangelogRelease {
  version: string;
  anchor: string;
  date: string;
  isPrerelease: boolean;
  releaseUrl: string;
  introHtml: string;
  groups: ChangelogGroup[];
  fullHtml: string;
}

const REPO_BLOB_BASE = `${SITE.githubUrl}/blob/main/`;

function normalizeRepoLinks(md: string): string {
  // Rewrite relative repo file references (e.g. (docs/dev/ui-framework.md)) to GitHub blob URLs,
  // and update legacy wesleyel.github.io/flowie/app/ references to flowie.org/app/.
  return md
    .replace(/https:\/\/wesleyel\.github\.io\/flowie\/app\//g, `${SITE.url}/app/`)
    .replace(/https:\/\/wesleyel\.github\.io\/flowie\/download\.html/g, `${SITE.url}/download/`)
    .replace(/\]\((?!https?:\/\/|mailto:|#|\/)([A-Za-z0-9_./-]+(?:#[A-Za-z0-9_-]+)?)\)/g, (_, rel) => {
      return `](${REPO_BLOB_BASE}${rel.replace(/^\.\//, '')})`;
    });
}

function classifyHeading(raw: string): ChangeKind {
  const s = raw.trim().toLowerCase();
  if (s === 'added' || s === '新增') return 'added';
  if (s === 'changed' || s === '变更') return 'changed';
  if (s === 'fixed' || s === '修复') return 'fixed';
  return 'other';
}

export function loadChangelog(locale: LocaleKey): ChangelogRelease[] {
  const filename = locale === 'zh' ? 'CHANGELOG.zh-CN.md' : 'CHANGELOG.md';
  const filePath = resolve(process.cwd(), '.upstream', filename);
  if (!existsSync(filePath)) return [];

  const raw = normalizeRepoLinks(readFileSync(filePath, 'utf8'));
  const lines = raw.split(/\r?\n/);
  const releases: ChangelogRelease[] = [];

  let current: {
    version: string;
    date: string;
    introLines: string[];
    sections: { heading: string; kind: ChangeKind; lines: string[] }[];
  } | null = null;

  function flush() {
    if (!current) return;
    if (current.version.toLowerCase() === 'unreleased') {
      current = null;
      return;
    }
    const anchor = `v${current.version}`;
    const isPrerelease = /-rc\.\d+$/i.test(current.version);
    const introMd = current.introLines.join('\n').trim();
    const introHtml = introMd ? String(marked.parse(introMd)) : '';
    const groups: ChangelogGroup[] = current.sections
      .map((sec) => ({
        kind: sec.kind,
        label: sec.heading,
        html: String(marked.parse(sec.lines.join('\n').trim())),
      }))
      .filter((g) => g.html.trim().length > 0);

    const fullParts: string[] = [];
    if (introHtml) fullParts.push(introHtml);
    for (const g of groups) {
      fullParts.push(`<h3>${g.label}</h3>\n${g.html}`);
    }

    releases.push({
      version: current.version,
      anchor,
      date: current.date,
      isPrerelease,
      releaseUrl: `${SITE.githubUrl}/releases/tag/v${current.version}`,
      introHtml,
      groups,
      fullHtml: fullParts.join('\n'),
    });
    current = null;
  }

  for (const line of lines) {
    const h2 = line.match(/^##\s+\[([^\]]+)\](?:\s*-\s*(\d{4}-\d{2}-\d{2}))?/);
    if (h2) {
      flush();
      current = {
        version: h2[1].trim(),
        date: (h2[2] || '').trim(),
        introLines: [],
        sections: [],
      };
      continue;
    }
    if (!current) continue;

    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      const heading = h3[1].trim();
      current.sections.push({
        heading,
        kind: classifyHeading(heading),
        lines: [],
      });
      continue;
    }

    if (current.sections.length === 0) {
      current.introLines.push(line);
    } else {
      current.sections[current.sections.length - 1].lines.push(line);
    }
  }
  flush();

  return releases;
}

export interface StaticReleaseAsset {
  name: string;
  url: string;
  cdnUrl?: string;
  size: number;
}

export interface StaticReleaseItem {
  tag: string;
  version: string;
  date: string;
  url: string;
  isCandidate: boolean;
  macosArm64?: StaticReleaseAsset | null;
  macosX64?: StaticReleaseAsset | null;
  macosZip: StaticReleaseAsset | null;
  windowsZip: StaticReleaseAsset | null;
  windowsSetup?: StaticReleaseAsset | null;
  linuxAppImage: StaticReleaseAsset | null;
  linuxTarGz: StaticReleaseAsset | null;
}

export function loadStaticReleases(): StaticReleaseItem[] {
  const filePath = resolve(process.cwd(), 'src/generated/releases.json');
  if (!existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}



/** Validated, separately generated Nightly data is never part of static release history. */
export function loadNightlyRelease(): StaticReleaseItem | null {
  const path = resolve(process.cwd(), 'public/updates/nightly.json');
  if (!existsSync(path)) return null;
  try {
    const data = JSON.parse(readFileSync(path, 'utf8'));
    if (data.channel !== 'nightly' || data.published !== true || data.source !== 'main') return null;
    return {
      tag: '',
      version: data.version,
      date: data.date,
      url: `${SITE.githubUrl}/commit/${data.commit}`,
      isCandidate: true,
      macosArm64: data.assets.macos_arm64,
      macosX64: data.assets.macos_x64,
      macosZip: null,
      windowsZip: data.assets.windows_x64,
      windowsSetup: data.assets.windows_x64_setup,
      linuxAppImage: data.assets.linux_appimage,
      linuxTarGz: data.assets.linux_tar_gz,
    };
  } catch {
    return null;
  }
}
