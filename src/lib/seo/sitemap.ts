// Sitemap rules for @astrojs/sitemap (P1.SEO.01, tech.md §12.3). Imported by astro.config.ts, so
// it uses no `@/` aliases and no Astro runtime modules.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

import { DEFAULT_LOCALE, splitLocale } from '../i18n.ts';
import { hasPublishedPost } from './blog-visibility.ts';

/** Path prefixes that never belong in the sitemap: dev harnesses and the API (tech.md §12.1). */
const EXCLUDED_PREFIXES = ['/_dev', '/api'] as const;

/** Exact paths excluded because the page is noindex. */
const EXCLUDED_PATHS = ['/404'] as const;

/** URL section → content collection folder that feeds its pages. */
const SECTION_COLLECTIONS: Readonly<Record<string, string>> = {
  work: 'projects',
  blog: 'posts',
  services: 'services',
  lab: 'lab',
};

const POSTS_DIR = 'src/content/posts';

function postSources(): string[] {
  if (!existsSync(POSTS_DIR)) return [];
  return readdirSync(POSTS_DIR)
    .map((slug) => `${POSTS_DIR}/${slug}/index.mdx`)
    .filter((file) => existsSync(file))
    .map((file) => readFileSync(file, 'utf8'));
}

/** Path of a page URL, without trailing slash or `.html` (Astro reports `/about.html` for `format: 'file'`). */
export function pathnameOf(pageUrl: string): string {
  const { pathname } = new URL(pageUrl);
  const clean = pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  return clean.length > 1 ? clean.replace(/\/+$/, '') : '/';
}

/** False for noindex pages (404, an empty blog), dev pages and API routes. */
export function isSitemapPage(
  pageUrl: string,
  hasPosts: boolean = hasPublishedPost(postSources()),
): boolean {
  const path = pathnameOf(pageUrl);
  if (path === '/blog' && !hasPosts) return false;
  if ((EXCLUDED_PATHS as readonly string[]).includes(path)) return false;
  return !EXCLUDED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Repo paths whose last commit decides the page's `lastmod`: the page file(s) and, for pages
 * generated from a content collection, that entry. Layout and style changes are deliberately not
 * included, because they are not a change of the page's content.
 */
export function sourceCandidates(pathname: string): string[] {
  const { locale, path } = splitLocale(pathname);
  // A Bosnian page renders the English page file with the texts of src/i18n/bs (P5.UP.25); a case
  // study keeps both languages in the folder of its project.
  if (locale !== DEFAULT_LOCALE) {
    const route = path === '/' ? 'index' : path.slice(1);
    return [
      ...new Set([
        ...sourceCandidates(path),
        `src/i18n/${locale}`,
        `src/pages/${locale}/${route}.astro`,
        `src/pages/${locale}/${route}/index.astro`,
        `src/pages/${locale}/${route.split('/')[0]}/[slug].astro`,
      ]),
    ];
  }
  if (pathname === '/') return ['src/pages/index.astro'];
  const [section = '', slug] = pathname.slice(1).split('/');
  const candidates = [
    `src/pages/${section}.astro`,
    `src/pages/${section}/index.astro`,
    `src/pages/${pathname.slice(1)}.astro`,
    `src/pages/${pathname.slice(1)}/index.astro`,
  ];
  const collection = SECTION_COLLECTIONS[section];
  if (collection && slug) {
    candidates.push(
      `src/pages/${section}/[slug].astro`,
      `src/pages/${section}/[...page].astro`,
      `src/content/${collection}/${slug}`,
      `src/content/${collection}/${slug}.mdx`,
    );
  } else if (collection) {
    candidates.push(`src/content/${collection}`);
  }
  return [...new Set(candidates)];
}

/** Returns the ISO commit date of the newest commit touching any of `paths`, or undefined. */
export type GitDate = (paths: readonly string[]) => string | undefined;

export function gitCommitDate(paths: readonly string[]): string | undefined {
  try {
    // A shallow clone (default CI checkout) would stamp every page with the tip commit's date.
    // No date is more honest than a wrong one.
    const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
      encoding: 'utf8',
    }).trim();
    if (shallow !== 'false') return undefined;
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...paths], {
      encoding: 'utf8',
    }).trim();
    return out === '' ? undefined : out;
  } catch {
    return undefined;
  }
}

/** `lastmod` as a UTC W3C datetime, or undefined when git knows nothing about the page. */
export function lastmodFor(pageUrl: string, gitDate: GitDate = gitCommitDate): string | undefined {
  const date = gitDate(sourceCandidates(pathnameOf(pageUrl)));
  if (!date) return undefined;
  const time = new Date(date);
  return Number.isNaN(time.getTime()) ? undefined : time.toISOString();
}

export interface SitemapItem {
  url: string;
  lastmod?: string;
}

/** `serialize` hook: adds `lastmod` from git when it is known. */
export function serializeSitemapItem<T extends SitemapItem>(item: T, gitDate?: GitDate): T {
  const lastmod = lastmodFor(item.url, gitDate);
  return lastmod ? { ...item, lastmod } : item;
}
