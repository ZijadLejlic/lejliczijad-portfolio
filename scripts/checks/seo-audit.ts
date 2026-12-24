// Technical SEO audit of a running site (P3.SEO.01): crawls from `/` and the sitemap and reports
// status codes, redirecting links, canonical and robots mistakes, duplicates, click depth, orphan
// pages and title/description lengths. It only sends GET requests.
//
// Usage: node scripts/checks/seo-audit.ts [base URL]   (default: the production site)
// Exit codes: 0 = no errors (warnings allowed), 1 = errors, 2 = the site cannot be reached.
// Preview and local builds are `noindex` everywhere, so robots checks are skipped when `/` is.

import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { site } from '../../src/data/site.ts';

const ORIGIN = site.url.replace(/\/$/, '');
/** Limits from AGENTS.md §8 and tech.md §12.1. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 140;
export const DESCRIPTION_MAX = 160;
const MAX_DEPTH = 3;
const MIN_INBOUND = 2;
const TIMEOUT_MS = 20_000;
/** Not site content: the API and Cloudflare's own endpoints. */
const SKIP_PATH = /^\/(api|cdn-cgi)(\/|$)/;

export interface Page {
  status: number;
  /** `Location` of a redirect, as a path. */
  location?: string;
  noindex: boolean;
  titles: string[];
  descriptions: string[];
  canonicals: string[];
  /** Internal link targets exactly as written (path only), without query or fragment. */
  links: string[];
  /** Hash of the visible text in <main>, to find duplicate pages. */
  content?: string;
  /** Clicks from `/`; absent for pages no link path reaches. */
  depth?: number;
}

export interface Crawl {
  pages: Map<string, Page>;
  sitemap: string[];
}

export interface Report {
  errors: string[];
  warnings: string[];
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

function decode(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function attribute(tag: string, name: string): string | undefined {
  const value = new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(tag)?.[1];
  return value === undefined ? undefined : decode(value);
}

/** Path of a link to this site, or undefined for external links, mail, phone and fragments. */
export function internalPath(href: string, from: string, base: string): string | undefined {
  if (href === '' || href.startsWith('#')) return undefined;
  let url: URL;
  try {
    url = new URL(href, new URL(from, base));
  } catch {
    return undefined;
  }
  if (url.origin !== new URL(base).origin && url.origin !== ORIGIN) return undefined;
  return url.pathname;
}

/** Comments and raw blocks: matched so that nothing inside them is read as markup. */
const SKIPPED = ['script', 'style', 'template']
  .map((name) => `<${name}\\b[\\s\\S]*?</${name}\\s*>`)
  .concat('<!--[\\s\\S]*?-->')
  .join('|');
/** A skipped block, a title with its text, or a tag. The page is only read, never rewritten. */
const TOKEN = new RegExp(
  `(${SKIPPED})|<title\\b[^>]*>([\\s\\S]*?)</title\\s*>|<(/?[a-z][a-z0-9-]*)\\b[^>]*>`,
  'gi',
);
const MARKUP = new RegExp(`(?:${SKIPPED}|<[^>]*>)`, 'i');

export function parsePage(html: string, path: string, base: string): Omit<Page, 'status'> {
  const titles: string[] = [];
  const descriptions: string[] = [];
  const canonicals: string[] = [];
  const links = new Set<string>();
  let noindex = false;
  let inHead = false;
  let mainStart: number | undefined;
  let text = '';
  for (const match of html.matchAll(TOKEN)) {
    const [tag, skipped, title, rawName] = match;
    if (skipped) continue;
    if (title !== undefined) {
      // An <svg><title> in the body is not the page title.
      if (inHead) titles.push(decode(title).trim());
      continue;
    }
    const name = rawName?.toLowerCase();
    if (name === 'head' || name === '/head') inHead = name === 'head';
    else if (name === 'main') mainStart = match.index + tag.length;
    else if (name === '/main' && mainStart !== undefined) {
      text = html.slice(mainStart, match.index).split(MARKUP).join(' ').replace(/\s+/g, ' ').trim();
    } else if (name === 'a') {
      const target = internalPath(attribute(tag, 'href') ?? '', path, base);
      if (target !== undefined && !SKIP_PATH.test(target)) links.add(target);
    } else if (inHead && name === 'meta') {
      const key = attribute(tag, 'name')?.toLowerCase();
      const value = attribute(tag, 'content') ?? '';
      if (key === 'description') descriptions.push(value);
      if (key === 'robots' && value.includes('noindex')) noindex = true;
    } else if (inHead && name === 'link' && attribute(tag, 'rel') === 'canonical') {
      canonicals.push(attribute(tag, 'href') ?? '');
    }
  }
  return {
    noindex,
    titles,
    descriptions,
    canonicals,
    links: [...links],
    content: text ? createHash('sha256').update(text).digest('hex') : undefined,
  };
}

async function get(url: string, fetcher: Fetch): Promise<Response> {
  return fetcher(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
}

/** Breadth-first from `/`, so the first depth a page gets is its shortest; sitemap extras last. */
export async function crawl(base: string, fetcher: Fetch = fetch): Promise<Crawl> {
  const sitemap: string[] = [];
  const locations = async (path: string): Promise<string[]> => {
    const response = await get(new URL(path, base).href, fetcher);
    if (!response.ok) return [];
    const xml = await response.text();
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (m) => new URL(decode(m[1] ?? '')).pathname,
    );
  };
  for (const part of await locations('/sitemap-index.xml'))
    sitemap.push(...(await locations(part)));

  const pages = new Map<string, Page>();
  const queue: { path: string; depth?: number }[] = [{ path: '/', depth: 0 }];
  let extras = [...sitemap];
  while (queue.length > 0 || extras.length > 0) {
    if (queue.length === 0) {
      queue.push(...extras.map((path) => ({ path })));
      extras = [];
    }
    const { path, depth } = queue.shift() as { path: string; depth?: number };
    if (pages.has(path)) continue;
    const response = await get(new URL(path, base).href, fetcher);
    const location = response.headers.get('location');
    const isHtml = response.headers.get('content-type')?.includes('text/html');
    const body = response.ok && isHtml ? await response.text() : '';
    const page: Page = {
      status: response.status,
      ...(location ? { location: new URL(location, base).pathname } : {}),
      ...parsePage(body, path, base),
      ...(depth === undefined ? {} : { depth }),
    };
    if (response.headers.get('x-robots-tag')?.includes('noindex')) page.noindex = true;
    pages.set(path, page);
    const next = page.location ? [page.location] : page.links;
    const nextDepth = depth === undefined ? undefined : depth + (page.location ? 0 : 1);
    for (const target of next) queue.push({ path: target, depth: nextDepth });
  }
  return { pages, sitemap };
}

function duplicates(entries: [string, string][]): string[][] {
  const byValue = new Map<string, string[]>();
  for (const [value, path] of entries) byValue.set(value, [...(byValue.get(value) ?? []), path]);
  return [...byValue.values()].filter((paths) => paths.length > 1);
}

export function audit({ pages, sitemap }: Crawl): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const production = pages.get('/')?.noindex === false;
  // Indexable HTML pages; assets (a PDF, an image) have no title and are only status-checked.
  const html = [...pages].filter(([, page]) => page.status === 200 && page.titles.length > 0);

  for (const [path, page] of pages) {
    const sources = html.filter(([from, p]) => from !== path && p.links.includes(path));
    const from = sources.length > 0 ? ` (linked from ${sources[0]?.[0]})` : '';
    if (page.status >= 400) errors.push(`${path}: status ${page.status}${from}`);
    else if (page.status >= 300) errors.push(`${path}: redirects to ${page.location}${from}`);
  }
  if (sitemap.length === 0) errors.push('sitemap: empty or missing');

  for (const [path, page] of html) {
    const inSitemap = sitemap.includes(path);
    if (production && page.noindex) {
      if (inSitemap) errors.push(`${path}: noindex page is in the sitemap`);
      continue;
    }
    if (!inSitemap) errors.push(`${path}: indexable page is missing from the sitemap`);
    const [title, ...moreTitles] = page.titles;
    const [description, ...moreDescriptions] = page.descriptions;
    const [canonical, ...moreCanonicals] = page.canonicals;
    if (moreTitles.length > 0) errors.push(`${path}: more than one <title>`);
    if (!title) errors.push(`${path}: empty title`);
    else if (title.length > TITLE_MAX)
      warnings.push(`${path}: title is ${title.length} characters`);
    if (!description || moreDescriptions.length > 0) {
      errors.push(`${path}: needs exactly one meta description`);
    } else if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) {
      warnings.push(`${path}: description is ${description.length} characters`);
    }
    // The canonical is absolute on the production origin, whichever host served the page.
    const expected = `${ORIGIN}${path}`;
    if (moreCanonicals.length > 0 || canonical !== expected) {
      errors.push(`${path}: canonical is ${canonical ?? 'missing'}, expected ${expected}`);
    }
    if (page.depth === undefined) errors.push(`${path}: orphan, no link path from /`);
    else if (page.depth > MAX_DEPTH) warnings.push(`${path}: ${page.depth} clicks from /`);
    const inbound = html.filter(([from, p]) => from !== path && p.links.includes(path)).length;
    if (path !== '/' && inbound < MIN_INBOUND) {
      warnings.push(`${path}: only ${inbound} page(s) link to it`);
    }
  }

  const fields: [string, (page: Page) => string | undefined][] = [
    ['title', (page) => page.titles[0]],
    ['description', (page) => page.descriptions[0]],
    ['content', (page) => page.content],
  ];
  for (const [name, read] of fields) {
    const entries = html.flatMap(([path, page]): [string, string][] => {
      const value = read(page);
      return value ? [[value, path]] : [];
    });
    for (const paths of duplicates(entries)) errors.push(`duplicate ${name}: ${paths.join(', ')}`);
  }
  return { errors, warnings };
}

async function main(): Promise<number> {
  const base = process.argv[2] ?? ORIGIN;
  let result: Crawl;
  try {
    result = await crawl(base);
  } catch (error) {
    console.error(`Cannot crawl ${base}: ${error instanceof Error ? error.message : error}`);
    return 2;
  }
  console.log(`path | status | depth | title | description`);
  for (const [path, page] of [...result.pages].sort(([a], [b]) => a.localeCompare(b))) {
    const length = (value?: string) => value?.length ?? '-';
    console.log(
      [
        path,
        page.status,
        page.depth ?? '-',
        length(page.titles[0]),
        length(page.descriptions[0]),
      ].join(' | '),
    );
  }
  const { errors, warnings } = audit(result);
  for (const line of errors) console.log(`ERROR ${line}`);
  for (const line of warnings) console.log(`WARN  ${line}`);
  console.log(
    `${result.pages.size} URLs, ${errors.length} error(s), ${warnings.length} warning(s).`,
  );
  return errors.length > 0 ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await main());
}
