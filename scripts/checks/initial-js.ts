// Initial JS check (P1.FX.04, NFR-01): for every built page, follows the scripts the browser runs
// on load (module scripts, inline modules, modulepreload links and their static imports) and fails
// when three.js is among them or the total exceeds the initial JS budget. Dynamic `import()`
// targets are not followed: that is how the FX chunk (src/fx/boot.ts → src/fx/index.ts) and the
// debug panel load later.
//
// Usage: node scripts/checks/initial-js.ts [dist/client]   (run after `pnpm build`)
// Exit codes: 0 = within budget and no three.js, 1 = a page failed, 2 = no build output.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/** NFR-01: initial JS ≤ 90 KB gzip, without the lazily loaded WebGL chunk. */
export const INITIAL_JS_BUDGET_BYTES = 90 * 1024;

// Strings three.js keeps after minification: the global revision flag and its renderer warnings.
const THREE_SIGNATURES = [/__THREE__/, /THREE\.WebGLRenderer/];

const DEFAULT_DIR = join('dist', 'client');

// Dev harness pages (/_dev/fx, /_dev/transitions) drive the renderer directly, so they import
// three.js up front on purpose. They are never in a production build (src/lib/dev-pages.ts).
const IGNORED_DIRS = new Set(['_dev']);

/** `src` of module scripts and `href` of modulepreload links, in document order. */
export function scriptUrls(html: string): string[] {
  const urls: string[] = [];
  for (const match of html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/g)) {
    if (match[1]) urls.push(match[1]);
  }
  for (const match of html.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*\bhref="([^"]+)"/g)) {
    if (match[1]) urls.push(match[1]);
  }
  return urls;
}

/** Bodies of inline `<script type="module">` tags (Astro inlines small scripts without imports). */
export function inlineModules(html: string): string[] {
  const bodies: string[] = [];
  for (const match of html.matchAll(
    /<script\b(?![^>]*\bsrc=)[^>]*\btype="module"[^>]*>([\s\S]*?)<\/script>/g,
  )) {
    if (match[1]) bodies.push(match[1]);
  }
  return bodies;
}

/**
 * Specifiers of static imports and re-exports (`import x from "./a.js"`, `import"./a.js"`,
 * `export * from "./a.js"`). A dynamic `import("./a.js")` has a parenthesis and does not match.
 */
export function staticImports(code: string): string[] {
  const specifiers = new Set<string>();
  const pattern = /\b(?:import|export)\s*(?:[\w$*{}\s,]+?\s*from\s*)?["'`]([^"'`]+\.js)["'`]/g;
  for (const match of code.matchAll(pattern)) {
    if (match[1]) specifiers.add(match[1]);
  }
  return [...specifiers];
}

export function containsThree(code: string): boolean {
  return THREE_SIGNATURES.some((signature) => signature.test(code));
}

export interface PageReport {
  page: string;
  files: string[];
  gzipBytes: number;
  threeFiles: string[];
}

function resolveUrl(url: string, fromFile: string | null, root: string): string | null {
  if (/^[a-z]+:\/\//i.test(url)) return null; // third-party scripts are not part of the build
  if (url.startsWith('/')) return join(root, url);
  return fromFile ? resolve(dirname(fromFile), url) : join(root, url);
}

/** Path relative to `root` with `/` separators, so reports read the same on Windows and macOS. */
function fromRoot(root: string, file: string): string {
  return relative(root, file).split(sep).join('/');
}

export function analyzePage(htmlFile: string, root: string): PageReport {
  const html = readFileSync(htmlFile, 'utf8');
  const seen = new Set<string>();
  const queue: string[] = [];
  let gzipBytes = 0;
  const threeFiles: string[] = [];

  const visit = (code: string, file: string | null): void => {
    gzipBytes += gzipSync(code).length;
    if (containsThree(code)) threeFiles.push(file ? fromRoot(root, file) : '(inline script)');
    for (const specifier of staticImports(code)) {
      const next = resolveUrl(specifier, file, root);
      if (next) queue.push(next);
    }
  };

  for (const url of scriptUrls(html)) {
    const file = resolveUrl(url, null, root);
    if (file) queue.push(file);
  }
  for (const body of inlineModules(html)) visit(body, null);

  while (queue.length > 0) {
    const file = queue.shift();
    if (file === undefined || seen.has(file)) continue;
    seen.add(file);
    if (!existsSync(file))
      throw new Error(`${fromRoot(root, htmlFile)} references missing ${file}`);
    visit(readFileSync(file, 'utf8'), file);
  }

  return {
    page: fromRoot(root, htmlFile),
    files: [...seen].map((file) => fromRoot(root, file)).sort(),
    gzipBytes,
    threeFiles,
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

export function analyzeBuild(root: string): PageReport[] {
  return listHtml(root).map((file) => analyzePage(file, root));
}

function kb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function main(argv: readonly string[]): number {
  const root = resolve(argv[0] ?? DEFAULT_DIR);
  if (!existsSync(root)) {
    console.error(
      `initial-js: ${relative(process.cwd(), root)} does not exist. Run pnpm build first.`,
    );
    return 2;
  }
  const reports = analyzeBuild(root);
  let failed = false;
  for (const report of reports) {
    const problems: string[] = [];
    if (report.threeFiles.length > 0) problems.push(`three.js in ${report.threeFiles.join(', ')}`);
    if (report.gzipBytes > INITIAL_JS_BUDGET_BYTES) {
      problems.push(`over budget (${kb(INITIAL_JS_BUDGET_BYTES)})`);
    }
    const line = `  ${report.page}  ${kb(report.gzipBytes)} gzip, ${report.files.length} file(s)`;
    if (problems.length > 0) {
      failed = true;
      console.error(`${line}  ✗ ${problems.join('; ')}`);
    } else {
      console.log(line);
    }
  }
  const largest = Math.max(0, ...reports.map((report) => report.gzipBytes));
  const summary = `initial-js: ${reports.length} page(s), largest initial JS ${kb(largest)} gzip`;
  if (failed) {
    console.error(
      `${summary}. three.js must load lazily (src/fx/boot.ts) and initial JS must fit NFR-01.`,
    );
    return 1;
  }
  console.log(`${summary}, no three.js.`);
  return 0;
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  process.exitCode = main(process.argv.slice(2));
}
