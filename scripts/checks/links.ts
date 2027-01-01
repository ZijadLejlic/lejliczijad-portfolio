// Broken-link check on real build output (P1.QA.07, tech.md §16): crawls the built pages from index.html
// with linkinator, following every internal link, and verifies images, scripts, stylesheets and
// #fragment targets too.
//
// Two modes, so the required CI check never depends on somebody else's server:
//   internal (default)  external URLs are not requested; any broken internal link fails the run.
//   --external          external URLs are requested too and only they are reported (weekly, see
//                       .github/workflows/external-links.yml). Bot walls answer 403/429/999 to
//                       scripts even when the page is fine, so those count as a warning, not a failure.
// The site's own absolute URLs (canonical, hreflang, sitemap) are rewritten to the local server, so
// they are checked against this build and not against whatever is deployed.
//
// Pages the header and footer already link to but that are not built yet (their own tasks in prd.md)
// are listed in PENDING_ROUTES, so the check can guard everything else today. An entry whose page
// now exists fails the run (delete it), and `--strict` ignores the list: that is the launch gate.
//
// Usage: node scripts/checks/links.ts [--external] [--strict] [dir]   (after `pnpm build`)
// Exit codes: 0 = clean, 1 = broken links, 2 = no build output.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LinkChecker, LinkState, type LinkResult } from 'linkinator';

import { PROJECT_TYPES } from '../../src/data/pricing.ts';
import { site } from '../../src/data/site.ts';
import { VIDEO_ASSET_DIR } from '../../src/lib/video.ts';
import { CLIENT_DIR } from './build-output.ts';

/** Fixed so the site's own absolute URLs can be rewritten to it. */
const SERVER_PORT = 4399;
const siteOrigin = site.url.replace(/\/$/, '');
/** The site's own host counts as internal: its URLs are rewritten to the local server below. */
const INTERNAL_HOSTS = new Set(['localhost', '127.0.0.1', new URL(site.url).hostname]);
/**
 * Routes that are linked but not built yet. Remove each one when its page lands; the list must be
 * empty at launch (`pnpm check:links:strict`).
 */
export const PENDING_ROUTES: readonly string[] = [];
const REQUEST_TIMEOUT_MS = 20_000;
/** Pages and files that answer bots with these codes are alive; a human gets through. */
const BOT_WALL_STATUS = { '403': 'warn', '429': 'warn', '999': 'warn' } as const;

/**
 * True unless the URL is an http(s) address of another host. Local files (the crawl root is
 * reported as a disk path on Windows) and the site's own URLs count as internal.
 */
export function isInternal(url: string): boolean {
  try {
    const parsed = new URL(url);
    return !/^https?:$/.test(parsed.protocol) || INTERNAL_HOSTS.has(parsed.hostname);
  } catch {
    return true;
  }
}

/** Calculator type fragments are URL state, not DOM anchors. The page itself is still checked. */
export function isEstimateTypeFragment(fragment: string, url: string): boolean {
  const parsed = new URL(url);
  return (
    isInternal(url) &&
    parsed.pathname === '/estimate' &&
    PROJECT_TYPES.some((type) => fragment === `type=${type}`)
  );
}

/** A link as a short, readable site path. */
function shorten(url: string, dir: string): string {
  return url
    .replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, '')
    .replace(dir, '')
    .replaceAll('\\', '/');
}

/** Broken links of a crawl for one mode, as readable lines. */
export function brokenLinks(
  links: LinkResult[],
  external: boolean,
  dir = '',
  pending: readonly string[] = [],
): string[] {
  const lines = links
    .filter((link) => link.state === LinkState.BROKEN && isInternal(link.url) !== external)
    .filter((link) => !pending.includes(shorten(link.url, dir).replace(/[?#].*$/, '')))
    .map((link) => {
      const from = link.parent ? ` (linked from ${shorten(link.parent, dir) || '/'})` : '';
      return `${shorten(link.url, dir) || '/'} [${link.status ?? 'no response'}]${from}`;
    });
  return [...new Set(lines)];
}

/** Pending routes that are built after all: the list is stale and hides nothing, so drop them. */
export function stalePending(dir: string, pending: readonly string[]): string[] {
  return pending
    .filter((route) => fileFor(dir, route) !== undefined)
    .map((route) => `${route} is built now: remove it from PENDING_ROUTES`);
}

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

/** File a request path maps to, the way the host serves it: `/lab` is `lab.html` before `lab/`. */
export function fileFor(dir: string, pathname: string): string | undefined {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return undefined;
  }
  // The Worker serves /media/<file> from the video folder (src/server/media.ts).
  const path = decoded.replace(/^\/media\//, `${VIDEO_ASSET_DIR}/`).replace(/\/+$/, '');
  const base = resolve(dir, '.' + path);
  if (base !== dir && !base.startsWith(dir + sep)) return undefined;
  for (const candidate of [base, base + '.html', join(base, 'index.html')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return undefined;
}

/**
 * A small static server over the build, closer to the real host than linkinator's own: extensionless
 * routes resolve to `<route>.html` first (so `/lab` is the page, not the `lab/` folder), and a
 * missing path answers 404 with the site's 404 page.
 */
function serve(dir: string, port: number): Promise<Server> {
  const server = createServer((request, response) => {
    const file = fileFor(dir, new URL(request.url ?? '/', 'http://localhost').pathname);
    const notFound = join(dir, '404.html');
    const target = file ?? (existsSync(notFound) ? notFound : undefined);
    if (!target) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(file ? 200 : 404, {
      'content-type': CONTENT_TYPES[extname(target)] ?? 'application/octet-stream',
    });
    response.end(readFileSync(target));
  });
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => done(server));
  });
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const external = args.includes('--external');
  const strict = args.includes('--strict');
  const dir = resolve(args.find((arg) => !arg.startsWith('--')) ?? CLIENT_DIR);
  if (!existsSync(dir)) {
    console.error(`No build output at ${dir}. Run pnpm build first.`);
    return 2;
  }

  const server = await serve(dir, SERVER_PORT);
  const result = await new LinkChecker()
    .check({
      path: `http://127.0.0.1:${SERVER_PORT}/`,
      recurse: true,
      checkFragments: true,
      fragmentsToSkip: (fragment, url) => Promise.resolve(isEstimateTypeFragment(fragment, url)),
      timeout: REQUEST_TIMEOUT_MS,
      retry: true,
      retryErrors: true,
      retryErrorsCount: 3,
      statusCodes: BOT_WALL_STATUS,
      urlRewriteExpressions: [
        {
          pattern: new RegExp(`^${siteOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
          replacement: `http://localhost:${SERVER_PORT}`,
        },
      ],
      // Internal mode never leaves the machine. Skipped URLs are not crawled, so only external
      // ones may be skipped here.
      linksToSkip: async (url) => !external && !isInternal(url),
    })
    .finally(() => server.close());

  const pending = external || strict ? [] : PENDING_ROUTES;
  const problems = [
    ...brokenLinks(result.links, external, dir, pending),
    ...stalePending(dir, pending),
  ];
  const checked = result.links.filter((link) => link.state !== LinkState.SKIPPED);
  const scope = external ? 'external' : 'internal';
  if (problems.length === 0) {
    console.log(`Link check (${scope}): ${checked.length} URLs scanned, none broken.`);
    return 0;
  }
  console.error(`Link check (${scope}) failed (${problems.length}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await main());
}
