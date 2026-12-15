// Page weight budgets (P1.QA.06, NFR-01): CSS ≤ 35 KB gzip and at most 3 preloaded fonts per
// page; preloaded fonts together ≤ 90 KB (tech.md §14). Initial JS has its own check
// (initial-js.ts). Lighthouse cannot enforce these: its preview server does not compress, so
// transfer sizes there are raw bytes, not the gzip sizes the budgets are written in.
//
// Usage: node scripts/checks/page-budgets.ts [dist/client]   (run after `pnpm build`)
// Exit codes: 0 = within budget, 1 = a page failed, 2 = no build output.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const CSS_BUDGET_BYTES = 35 * 1024;
export const MAX_PRELOADED_FONTS = 3;
export const PRELOADED_FONTS_BUDGET_BYTES = 90 * 1024;

const DEFAULT_DIR = join('dist', 'client');
const IGNORED_DIRS = new Set(['_dev']);

/** `href` of stylesheet links, in document order. */
export function stylesheetUrls(html: string): string[] {
  const urls: string[] = [];
  for (const tag of html.matchAll(/<link\b[^>]*>/g)) {
    if (!/\brel="stylesheet"/.test(tag[0])) continue;
    const href = /\bhref="([^"]+)"/.exec(tag[0])?.[1];
    if (href) urls.push(href);
  }
  return urls;
}

/** Bodies of inline `<style>` tags. */
export function inlineStyles(html: string): string[] {
  return [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].flatMap((m) =>
    m[1] ? [m[1]] : [],
  );
}

/** `href` of `<link rel="preload" as="font">`. */
export function fontPreloads(html: string): string[] {
  const urls: string[] = [];
  for (const tag of html.matchAll(/<link\b[^>]*>/g)) {
    if (!/\brel="preload"/.test(tag[0]) || !/\bas="font"/.test(tag[0])) continue;
    const href = /\bhref="([^"]+)"/.exec(tag[0])?.[1];
    if (href) urls.push(href);
  }
  return urls;
}

export interface PageBudgetReport {
  page: string;
  cssGzipBytes: number;
  fontCount: number;
  fontBytes: number;
}

function sizeOf(url: string, root: string): number {
  if (/^[a-z]+:\/\//i.test(url)) return 0; // third-party: not part of the build
  const file = join(root, url);
  if (!existsSync(file)) throw new Error(`${url} is referenced but missing in the build`);
  return statSync(file).size;
}

export function analyzePage(htmlFile: string, root: string): PageBudgetReport {
  const html = readFileSync(htmlFile, 'utf8');
  // One gzip stream per file mirrors what the browser downloads (each file is compressed alone).
  let cssGzipBytes = 0;
  for (const url of stylesheetUrls(html)) {
    cssGzipBytes += gzipSync(readFileSync(join(root, url))).length;
  }
  for (const css of inlineStyles(html)) cssGzipBytes += gzipSync(css).length;
  const fonts = fontPreloads(html);
  return {
    page: relative(root, htmlFile).split(sep).join('/'),
    cssGzipBytes,
    fontCount: fonts.length,
    fontBytes: fonts.reduce((sum, url) => sum + sizeOf(url, root), 0),
  };
}

function listHtml(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) files.push(...listHtml(path));
    } else if (entry.isFile() && entry.name.endsWith('.html')) files.push(path);
  }
  return files.sort();
}

export function problemsOf(report: PageBudgetReport): string[] {
  const problems: string[] = [];
  if (report.cssGzipBytes > CSS_BUDGET_BYTES) problems.push('CSS over 35 KB gzip');
  if (report.fontCount > MAX_PRELOADED_FONTS) {
    problems.push(`${report.fontCount} preloaded fonts (max ${MAX_PRELOADED_FONTS})`);
  }
  if (report.fontBytes > PRELOADED_FONTS_BUDGET_BYTES) problems.push('preloaded fonts over 90 KB');
  return problems;
}

function kb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function main(argv: readonly string[]): number {
  const root = resolve(argv[0] ?? DEFAULT_DIR);
  if (!existsSync(root)) {
    console.error('page-budgets: dist/client does not exist. Run pnpm build first.');
    return 2;
  }
  let failed = false;
  const reports = listHtml(root).map((file) => analyzePage(file, root));
  for (const report of reports) {
    const problems = problemsOf(report);
    const line = `  ${report.page}  CSS ${kb(report.cssGzipBytes)} gzip, ${report.fontCount} font(s) ${kb(report.fontBytes)}`;
    if (problems.length > 0) {
      failed = true;
      console.error(`${line}  ✗ ${problems.join('; ')}`);
    } else {
      console.log(line);
    }
  }
  console.log(`page-budgets: ${reports.length} page(s) ${failed ? 'FAILED' : 'within budget'}.`);
  return failed ? 1 : 0;
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  process.exitCode = main(process.argv.slice(2));
}
