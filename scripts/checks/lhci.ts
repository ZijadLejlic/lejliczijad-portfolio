// Lighthouse CI runner (P1.QA.06): audits every built page, mobile and desktop, against the
// thresholds in lighthouserc.json and lighthouserc.desktop.json.
//
// The page list comes from the build output, so a new template is audited the moment it is built;
// nobody has to remember to add it to a config. The 404 page is skipped (it answers 404, which
// Lighthouse refuses to score), /_dev pages (never in a production build) and pages that are noindex
// on purpose (the blog while it has no article), which would fail the SEO category.
//
// Lighthouse reads the robots meta, so run it on a PRODUCTION-env build (PUBLIC_DEPLOY_ENV=production):
// a preview build is `noindex` on purpose and would fail the SEO category.
//
// Usage: node scripts/checks/lhci.ts [mobile|desktop]   (after `pnpm build`; both without a name)
// Exit codes: 0 = all thresholds met, 1 = a profile failed, 2 = no build output or unknown profile.

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { site } from '../../src/data/site.ts';
import { isSitemapPage } from '../../src/lib/seo/sitemap.ts';
import { CLIENT_DIR } from './build-output.ts';

// Must match `startServerCommand` in both lighthouserc files.
const PREVIEW_ORIGIN = 'http://localhost:4323';
const PROFILES = [
  { name: 'mobile', config: 'lighthouserc.json' },
  { name: 'desktop', config: 'lighthouserc.desktop.json' },
] as const;
const SKIPPED = new Set(['404.html']);
const IGNORED_DIRS = new Set(['_dev']);

/** `index.html` → `/`, `lab.html` → `/lab`, `lab/x.html` → `/lab/x` (trailingSlash is `never`). */
export function routeOf(htmlFile: string): string {
  const path = htmlFile
    .split(sep)
    .join('/')
    .replace(/\.html$/, '');
  if (path === 'index') return '/';
  return `/${path.replace(/\/index$/, '')}`;
}

function listHtml(root: string, dir = root): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) files.push(...listHtml(root, path));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      const rel = relative(root, path);
      if (!SKIPPED.has(rel)) files.push(rel);
    }
  }
  return files.sort();
}

export function auditedRoutes(root: string): string[] {
  return listHtml(root)
    .map(routeOf)
    .filter((route) => isSitemapPage(`${site.url}${route}`));
}

function main(only?: string): number {
  const profiles = PROFILES.filter(({ name }) => only === undefined || name === only);
  if (profiles.length === 0) {
    console.error(`lhci: unknown profile "${only}". Use mobile or desktop.`);
    return 2;
  }
  const root = resolve(CLIENT_DIR);
  if (!existsSync(root)) {
    console.error(`lhci: ${root} does not exist. Run pnpm build first.`);
    return 2;
  }
  const routes = auditedRoutes(root);
  console.log(`lhci: ${routes.length} page(s): ${routes.join(' ')}`);
  const urlFlags = routes.map((route) => `--collect.url=${PREVIEW_ORIGIN}${route}`);

  let failed = false;
  for (const profile of profiles) {
    console.log(`\nlhci: ${profile.name} (${profile.config})`);
    const result = spawnSync(
      'pnpm',
      ['exec', 'lhci', 'autorun', `--config=${profile.config}`, ...urlFlags],
      // `pnpm` is a .cmd shim on Windows, which only a shell can start.
      { stdio: 'inherit', shell: process.platform === 'win32' },
    );
    if (result.status !== 0) {
      failed = true;
      console.error(`lhci: ${profile.name} did not meet the thresholds (exit ${result.status}).`);
    }
  }
  return failed ? 1 : 0;
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  process.exitCode = main(process.argv[2]);
}
