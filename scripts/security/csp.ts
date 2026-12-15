// Page Content-Security-Policy with build hashes (P3.SEC.02, tech.md §13.3).
//
// Astro's own `security.csp` is not used: it writes a per-page <meta> policy, which cannot carry
// frame-ancestors or report-to, and the policy of the first page stays in force after a
// ClientRouter navigation, so the next page's inline scripts would be blocked (ADR-020).
//
// Instead, after the build this integration reads every built HTML page, hashes the inline
// scripts, inline <style> elements and static `style` attributes, and writes ONE policy with the
// union of those hashes into the `/*` block of dist/client/_headers. Every page, and every page the
// router swaps in, is then covered by the policy of the first document. No 'unsafe-inline' for
// scripts or styles.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { AstroIntegration } from 'astro';

import { decodeEntities } from '../og/generate.ts';

/**
 * Cloudflare `_headers` limit for one header line (Workers static assets: "Custom headers",
 * Limits). A longer line would be cut or rejected on deploy, so the build fails first.
 */
export const MAX_HEADER_LINE_LENGTH = 2000;

/** The block in public/_headers that applies to every path; the policy line goes under it. */
export const ALL_PATHS_RULE = '/*';

const HEADER_NAME = 'Content-Security-Policy';

/**
 * Names the `report-to` group for the Reporting API. A relative URL resolves against the page, so
 * production and every PR preview report to their own Worker (P3.SEC.03, tech.md §9.6).
 */
export const REPORTING_ENDPOINTS = 'csp-endpoint="/api/csp-report"';

/**
 * Directives from tech.md §13.3, without hashes. The hash sources are appended at build.
 * - script-src: no app.cal.com; the booking embed is an iframe only (frame-src).
 * - img-src: no i.ytimg.com; LiteYouTube posters are local (tech.md §8, P1.DS.20).
 * - report-uri + report-to (P3.SEC.03): browsers with the Reporting API use report-to and ignore
 *   report-uri; Firefox and Safari still only send to report-uri. Both reach /api/csp-report.
 * - No upgrade-insecure-requests: HSTS already keeps the site on https and every URL it loads is
 *   relative or https, so it adds nothing; on `astro preview` (http://localhost) WebKit upgrades
 *   every request to https and the page breaks (ADR-020).
 */
export const BASE_DIRECTIVES = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    'https://challenges.cloudflare.com',
    'https://cloud.umami.is',
    'https://static.cloudflareinsights.com',
  ],
  'style-src': ["'self'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'", 'https://gateway.umami.is', 'https://cloudflareinsights.com'],
  'frame-src': [
    'https://challenges.cloudflare.com',
    'https://www.youtube-nocookie.com',
    'https://app.cal.com',
    'https://cal.com',
  ],
  'media-src': ["'self'"],
  'worker-src': ["'self'", 'blob:'],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"],
  'manifest-src': ["'self'"],
  'report-uri': ['/api/csp-report'],
  'report-to': ['csp-endpoint'],
} as const satisfies Record<string, readonly string[]>;

/** Hash sources found in the built pages, each as a CSP source (`'sha256-…'`). */
export interface InlineHashes {
  scripts: Set<string>;
  styles: Set<string>;
  styleAttributes: Set<string>;
}

export function emptyInlineHashes(): InlineHashes {
  return { scripts: new Set(), styles: new Set(), styleAttributes: new Set() };
}

/** CSP hash source for an inline script, style or style attribute, exactly as the browser hashes it. */
export function hashSource(content: string): string {
  return `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`;
}

// `type` values that make a <script> run. Data blocks (application/ld+json) are not scripts and
// CSP does not apply to them.
const EXECUTABLE_SCRIPT_TYPE = /^(?:|module|(?:text|application)\/(?:x-)?(?:java|ecma)script)$/i;
// End tags may carry whitespace and (ignored) attributes, e.g. `</script foo>`, as browsers accept.
const SCRIPT_ELEMENT = /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi;
const STYLE_ELEMENT = /<style\b[^>]*>([\s\S]*?)<\/style\b[^>]*>/gi;
// A `style` attribute inside a start tag: whitespace before it, quoted value. Text content cannot
// match because `<`, `>` and quotes are escaped in Astro's text output.
const STYLE_ATTRIBUTE = /<[a-z][^<>]*?\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const EVENT_HANDLER_ATTRIBUTE = /<[a-z][^<>]*?\s(on[a-z]+)\s*=/gi;

/**
 * The page with every match of `element` cut out. Not a sanitizer: it only keeps script and style
 * bodies from being read as markup by the attribute checks below.
 */
function withoutElements(html: string, element: RegExp): string {
  let rest = '';
  let from = 0;
  for (const match of html.matchAll(element)) {
    rest += `${html.slice(from, match.index)} `;
    from = match.index + match[0].length;
  }
  return rest + html.slice(from);
}

const ATTRIBUTE = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/** Attributes of a start tag by lowercase name; a bare attribute has the value ''. */
function parseAttributes(source: string): Map<string, string> {
  const parsed = new Map<string, string>();
  for (const match of source.matchAll(ATTRIBUTE)) {
    const name = match[1]?.toLowerCase();
    if (name) parsed.set(name, decodeEntities(match[2] ?? match[3] ?? match[4] ?? ''));
  }
  return parsed;
}

/**
 * Adds the hashes of one page's inline code to `into`. Throws on inline event handlers
 * (`onclick=…`): a hash cannot allow them without 'unsafe-hashes' for scripts, and the code rules
 * (tech.md §13.4) do not use them.
 */
export function collectInlineHashes(html: string, into: InlineHashes, page = 'page'): void {
  for (const match of html.matchAll(SCRIPT_ELEMENT)) {
    const attributes = parseAttributes(match[1] ?? '');
    if (attributes.has('src')) continue;
    const type = (attributes.get('type') ?? '').trim();
    if (!EXECUTABLE_SCRIPT_TYPE.test(type)) continue;
    if (type.toLowerCase() === 'module') {
      // After an inline module script the ClientRouter appends a `data:` module script, which
      // this policy blocks. astro.config.ts keeps component scripts as files for that reason.
      throw new Error(`${page}: inline module script; ship it as a file (see astro.config.ts).`);
    }
    into.scripts.add(hashSource(match[2] ?? ''));
  }
  for (const match of html.matchAll(STYLE_ELEMENT)) {
    into.styles.add(hashSource(match[1] ?? ''));
  }
  // Script and style bodies are not markup; drop them so their text cannot look like attributes.
  const markup = withoutElements(withoutElements(html, SCRIPT_ELEMENT), STYLE_ELEMENT);
  for (const match of markup.matchAll(STYLE_ATTRIBUTE)) {
    into.styleAttributes.add(hashSource(decodeEntities(match[1] ?? match[2] ?? '')));
  }
  const handler = EVENT_HANDLER_ATTRIBUTE.exec(markup);
  EVENT_HANDLER_ATTRIBUTE.lastIndex = 0;
  if (handler)
    throw new Error(`${page}: inline event handler "${handler[1]}" is not allowed by CSP.`);
}

const sorted = (values: Iterable<string>): string[] => [...values].sort();

/**
 * The policy for the given hashes. Static `style` attributes (Shiki code colors) are allowed one
 * value at a time through `style-src-attr 'unsafe-hashes'`; styles set from JS through CSSOM
 * (`el.style.x = …`, GSAP) are not governed by CSP.
 */
export function buildPolicy(hashes: InlineHashes): string {
  const directives: Record<string, readonly string[]> = {
    ...BASE_DIRECTIVES,
    'script-src': [...BASE_DIRECTIVES['script-src'], ...sorted(hashes.scripts)],
    'style-src': [...BASE_DIRECTIVES['style-src'], ...sorted(hashes.styles)],
  };
  if (hashes.styleAttributes.size > 0) {
    directives['style-src-attr'] = ["'unsafe-hashes'", ...sorted(hashes.styleAttributes)];
  }
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
}

/**
 * The `_headers` file with the policy and its Reporting-Endpoints header added as the first headers
 * of the `/*` block. Throws when there is no `/*` block, when it already has a policy, or when the
 * line is too long.
 */
export function addPolicyToHeaders(headersFile: string, policy: string): string {
  const lines = headersFile.split(/\r?\n/);
  const rule = lines.indexOf(ALL_PATHS_RULE);
  if (rule === -1) throw new Error(`_headers has no "${ALL_PATHS_RULE}" block for the CSP.`);
  if (
    lines.some((line) => line.trimStart().toLowerCase().startsWith(`${HEADER_NAME.toLowerCase()}:`))
  ) {
    throw new Error(`_headers already has a ${HEADER_NAME}; it is generated at build (P3.SEC.02).`);
  }
  const line = `  ${HEADER_NAME}: ${policy}`;
  if (line.length > MAX_HEADER_LINE_LENGTH) {
    throw new Error(
      `${HEADER_NAME} line is ${line.length} characters; Cloudflare allows ` +
        `${MAX_HEADER_LINE_LENGTH}. Move inline scripts or styles into files.`,
    );
  }
  lines.splice(rule + 1, 0, line, `  Reporting-Endpoints: ${REPORTING_ENDPOINTS}`);
  return lines.join('\n');
}

function htmlFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...htmlFiles(full));
    else if (entry.name.endsWith('.html')) found.push(full);
  }
  return found;
}

/** Hashes every built page in `clientDir` and writes the policy into its `_headers`. */
export function writePagePolicy(clientDir: string): {
  pages: number;
  hashes: InlineHashes;
  policy: string;
} {
  const hashes = emptyInlineHashes();
  const pages = htmlFiles(clientDir);
  for (const page of pages) collectInlineHashes(readFileSync(page, 'utf8'), hashes, page);
  const policy = buildPolicy(hashes);
  const headersPath = join(clientDir, '_headers');
  writeFileSync(headersPath, addPolicyToHeaders(readFileSync(headersPath, 'utf8'), policy));
  return { pages: pages.length, hashes, policy };
}

export function cspHashes(): AstroIntegration {
  return {
    name: 'lejliczijad:csp-hashes',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const { pages, hashes } = writePagePolicy(fileURLToPath(dir));
        logger.info(
          `CSP for ${pages} page(s): ${hashes.scripts.size} script, ${hashes.styles.size} style, ` +
            `${hashes.styleAttributes.size} style attribute hash(es).`,
        );
      },
    },
  };
}
