// Headings and internal links audit (P1.SEO.09, AGENTS.md §8): on real build output, every page
// must have exactly one h1, a heading outline that starts at h1 and never skips a level when it
// goes deeper, and at least one internal link pointing at it from another page (no orphans, so
// crawlers and visitors can reach it). The 404 page and /_dev pages are outside the audit: they
// are not content, and links from them do not count as inbound. A page that is not published yet
// (served in previews only, src/lib/dev-pages.ts) is audited, but may be an orphan: the site links
// to it only once it is published.
//
// Usage: node scripts/checks/headings.ts [dir]   (run after `pnpm build`)
// Exit codes: 0 = clean, 1 = problems found, 2 = no build output.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { site } from '../../src/data/site.ts';
import { DEV_PAGES } from '../../src/lib/dev-pages.ts';
import { isSitemapPage } from '../../src/lib/seo/sitemap.ts';
import { CLIENT_DIR } from './build-output.ts';

/** Pages that are not content: no audit, and their links are not inbound links. */
const EXCLUDED_PAGE = /^(404|_dev\/.*)$/;

/** Preview-only routes of pages that are not published yet, and the blog while it has no article. */
const UNPUBLISHED: ReadonlySet<string> = new Set([
  ...DEV_PAGES.map((page) => page.pattern).filter((pattern) => !pattern.startsWith('/_dev/')),
  ...['/blog'].filter((route) => !isSitemapPage(`${site.url}${route}`)),
]);

/**
 * Every heading and link in one pass. Comments, scripts, styles and templates are matched as
 * tokens and skipped, so nothing inside them counts. The page is only read, never rewritten.
 */
const TOKEN =
  /<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1\s*>|<h([1-6])\b|<a\b[^>]*?\bhref="([^"]*)"/gi;

function scan(html: string): { levels: number[]; hrefs: string[] } {
  const levels: number[] = [];
  const hrefs: string[] = [];
  for (const match of html.matchAll(TOKEN)) {
    if (match[2]) levels.push(Number(match[2]));
    else if (match[3] !== undefined) hrefs.push(match[3]);
  }
  return { levels, hrefs };
}

/** Heading levels in document order. */
export function headingLevels(html: string): number[] {
  return scan(html).levels;
}

/** Problems with one page's heading outline; empty when it is sound. */
export function outlineProblems(levels: number[]): string[] {
  const problems: string[] = [];
  const h1Count = levels.filter((level) => level === 1).length;
  if (h1Count !== 1) problems.push(`expected exactly one h1, found ${h1Count}`);
  if (levels[0] !== undefined && levels[0] !== 1) {
    problems.push(`outline starts at h${levels[0]}, not h1`);
  }
  for (let i = 1; i < levels.length; i += 1) {
    const prev = levels[i - 1] as number;
    const level = levels[i] as number;
    if (level > prev + 1) problems.push(`skips from h${prev} to h${level} (heading ${i + 1})`);
  }
  return problems;
}

/** Page route of a built file: `contact.html` → `/contact`, `index.html` → `/`. */
export function routeOf(file: string): string {
  const route = '/' + file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
  return route.length > 1 ? route.replace(/\/$/, '') : route;
}

/** Internal targets (routes) of the page's links, as routes without query or fragment. */
export function internalLinks(html: string, origin = site.url): string[] {
  const routes: string[] = [];
  for (const raw of scan(html).hrefs) {
    const href = raw.replace(/&amp;/g, '&').trim();
    let path: string;
    if (href.startsWith('/') && !href.startsWith('//')) path = href;
    else if (href.startsWith(origin + '/') || href === origin)
      path = href.slice(origin.length) || '/';
    else continue;
    const bare = (path.split(/[?#]/)[0] ?? '')
      .replace(/(^|\/)index\.html$/, '$1')
      .replace(/\.html$/, '');
    routes.push(bare.length > 1 ? bare.replace(/\/$/, '') : '/');
  }
  return routes;
}

/** Built HTML files under `dir`, relative with `/` separators. */
function htmlFiles(dir: string, root = dir): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...htmlFiles(full, root));
    else if (entry.name.endsWith('.html')) found.push(relative(root, full).split(sep).join('/'));
  }
  return found;
}

/** All problems in a build output folder, as readable lines. */
export function auditBuild(dir: string, unpublished = UNPUBLISHED): string[] {
  const pages = htmlFiles(dir)
    .filter((file) => !EXCLUDED_PAGE.test(file.replace(/\.html$/, '')))
    .map((file) => ({ route: routeOf(file), html: readFileSync(join(dir, file), 'utf8') }));

  const problems: string[] = [];
  const inbound = new Map<string, number>(pages.map((page) => [page.route, 0]));

  for (const page of pages) {
    for (const problem of outlineProblems(headingLevels(page.html))) {
      problems.push(`${page.route}: ${problem}`);
    }
    for (const target of new Set(internalLinks(page.html))) {
      if (target !== page.route && inbound.has(target)) {
        inbound.set(target, (inbound.get(target) ?? 0) + 1);
      }
    }
  }
  for (const [route, count] of inbound) {
    if (route !== '/' && count === 0 && !unpublished.has(route))
      problems.push(`${route}: orphan page, no internal link from another page`);
  }
  return problems;
}

function main(): number {
  const dir = resolve(process.argv[2] ?? CLIENT_DIR);
  if (!existsSync(dir)) {
    console.error(`No build output at ${dir}. Run pnpm build first.`);
    return 2;
  }
  const problems = auditBuild(dir);
  if (problems.length === 0) {
    console.log('Headings and links check: one h1, no skipped levels and no orphan pages.');
    return 0;
  }
  console.error(`Headings and links check failed (${problems.length}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main());
}
