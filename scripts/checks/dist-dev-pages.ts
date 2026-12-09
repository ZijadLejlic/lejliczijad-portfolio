// Production dist check (P1.DS.26): the dev-only pages under /_dev (component gallery, FX
// harnesses) must not exist in a production build, in the sitemap or in a link from a page. They
// are kept out by src/lib/dev-pages.ts (routes are only injected for dev, development and preview
// builds); this check proves it on real build output, so a future change that routes them again
// fails CI instead of shipping.
//
// Usage: node scripts/checks/dist-dev-pages.ts [dir]   (dir = a build made with PUBLIC_DEPLOY_ENV=production)
// Exit codes: 0 = clean, 1 = dev pages found, 2 = no build output.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_DIR = join('dist-prod-check', 'client');
const TEXT_FILE = /\.(html|xml|txt|json|webmanifest)$/;

/** Every path under `dir` (files and folders), relative to it, with `/` separators. */
function walk(dir: string, root = dir): { path: string; isDir: boolean }[] {
  const found: { path: string; isDir: boolean }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    found.push({ path: relative(root, full).split(sep).join('/'), isDir: entry.isDirectory() });
    if (entry.isDirectory()) found.push(...walk(full, root));
  }
  return found;
}

/** Problems found in a build output folder; empty when it holds no dev page. */
export function findDevPageLeaks(dir: string): string[] {
  const problems: string[] = [];
  for (const { path, isDir } of walk(dir)) {
    if (/(^|\/)_dev(\/|\.|$)/.test(path)) {
      problems.push(`${isDir ? 'folder' : 'file'} in build output: ${path}`);
      continue;
    }
    if (isDir || !TEXT_FILE.test(path)) continue;
    if (readFileSync(join(dir, path), 'utf8').includes('/_dev/')) {
      problems.push(`reference to /_dev/ in ${path}`);
    }
  }
  return problems;
}

function main(): number {
  const dir = resolve(process.argv[2] ?? DEFAULT_DIR);
  if (!existsSync(dir)) {
    console.error(`No build output at ${dir}. Build with PUBLIC_DEPLOY_ENV=production first.`);
    return 2;
  }
  const problems = findDevPageLeaks(dir);
  if (problems.length === 0) {
    console.log('Dev pages check: no /_dev pages in the production build.');
    return 0;
  }
  console.error(`Dev pages check failed (${problems.length}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main());
}
