// Early Hints for the preloaded fonts (P3.PERF.05, tech.md §14).
//
// Cloudflare builds its 103 Early Hints response only from `Link` headers with rel=preload or
// rel=preconnect, not from <link> elements in the HTML. After the build this integration reads the
// font preloads of every built page and repeats them as one `Link` header in the `/*` block of
// dist/client/_headers, so the hashed file names never have to be written by hand.
//
// Only fonts: every page preloads the same ones. There is no preconnect on purpose; third parties
// are deferred or contacted on click only (tech.md §15).

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { AstroIntegration } from 'astro';

import { fontPreloads } from '../checks/page-budgets.ts';
import { ALL_PATHS_RULE, MAX_HEADER_LINE_LENGTH } from '../security/csp.ts';

export function linkHeader(fontUrls: readonly string[]): string {
  return fontUrls
    .map((url) => `<${url}>; rel=preload; as=font; type="font/woff2"; crossorigin`)
    .join(', ');
}

/** The `_headers` file with the `Link` header added to the `/*` block. */
export function addLinkToHeaders(headersFile: string, value: string): string {
  const lines = headersFile.split(/\r?\n/);
  const rule = lines.indexOf(ALL_PATHS_RULE);
  if (rule === -1) throw new Error(`_headers has no "${ALL_PATHS_RULE}" block for Early Hints.`);
  const line = `  Link: ${value}`;
  if (line.length > MAX_HEADER_LINE_LENGTH) {
    throw new Error(`Link header line is ${line.length} characters, over the Cloudflare limit.`);
  }
  lines.splice(rule + 1, 0, line);
  return lines.join('\n');
}

// Dev pages (`_dev/`) are not part of the site.
function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '_dev' ? [] : htmlFiles(full);
    return entry.name.endsWith('.html') ? [full] : [];
  });
}

/** Writes the `Link` header for `clientDir`'s font preloads and returns the preloaded URLs. */
export function writeEarlyHints(clientDir: string): string[] {
  const urls = [
    ...new Set(htmlFiles(clientDir).flatMap((page) => fontPreloads(readFileSync(page, 'utf8')))),
  ].sort();
  if (urls.length === 0) throw new Error('No font preload found in the built pages.');
  const headersPath = join(clientDir, '_headers');
  writeFileSync(headersPath, addLinkToHeaders(readFileSync(headersPath, 'utf8'), linkHeader(urls)));
  return urls;
}

export function earlyHints(): AstroIntegration {
  return {
    name: 'lejliczijad:early-hints',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const urls = writeEarlyHints(fileURLToPath(dir));
        logger.info(`Link header for ${urls.length} preloaded font(s).`);
      },
    },
  };
}
