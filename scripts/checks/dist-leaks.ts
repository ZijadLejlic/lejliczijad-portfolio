// Production dist check (P3.SEC.12): the build output that gets deployed must not carry anything
// internal. It scans the whole output (client assets and the Worker bundle) for source maps,
// env and secret files, /_dev pages, private intake notes (content/intake, AGENTS.md §11) and the
// guide PDF, which people get only through a signed link (P2.LEAD).
// Run on the build made with PUBLIC_DEPLOY_ENV=production, like check:dev-pages.
//
// Usage: node scripts/checks/dist-leaks.ts [dir]   (dir = the build's outDir, not only client/)
// Exit codes: 0 = clean, 1 = leak found, 2 = no build output.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { findDevPageLeaks } from './dist-dev-pages.ts';

const DEFAULT_DIR = 'dist-prod-check';

const SOURCE_MAP_FILE = /\.(js|mjs|cjs|css)\.map$|\.map$/i;
const ENV_FILE = /(^|\/)(\.env(\.[^/]*)?|\.dev\.vars(\.[^/]*)?)$/i;
const KEY_FILE = /\.(pem|key|p12|pfx)$/i;
const INTAKE_SEGMENT = /(^|\/)(intake|lejliczijad-private)(\/|$)/i;
/** Both versions written by scripts/pdf/guide.ts. */
const GUIDE_PDF = /web-app-cost[^/]*\.pdf$/i;
/** Text we can search for references; binaries (fonts, images) are skipped. */
const TEXT_FILE = /\.(html|xml|txt|json|webmanifest|js|mjs|cjs|css|svg|md|map)$/i;
const SOURCE_MAP_REFERENCE = /[#@]\s*sourceMappingURL\s*=/;
const INTAKE_REFERENCE = /content\/intake/;
const PRIVATE_KEY_BLOCK = /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/;
/** The Cloudflare adapter writes the build's PUBLIC_* values here for `astro preview`. */
const ADAPTER_DEV_VARS = 'server/.dev.vars';
const PUBLIC_VAR_LINE = /^(?:PUBLIC_[A-Z0-9_]+=.*|\s*|#.*)$/;

/** True for the adapter's generated Worker-side .dev.vars, which holds only public values. */
function isPublicOnlyDevVars(dir: string, path: string): boolean {
  if (path !== ADAPTER_DEV_VARS) return false;
  return readFileSync(join(dir, path), 'utf8')
    .split(/\r?\n/)
    .every((line) => PUBLIC_VAR_LINE.test(line));
}

function walk(dir: string, root = dir): { path: string; isDir: boolean }[] {
  const found: { path: string; isDir: boolean }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    found.push({ path: relative(root, full).split(sep).join('/'), isDir: entry.isDirectory() });
    if (entry.isDirectory()) found.push(...walk(full, root));
  }
  return found;
}

/** Problems found in a build output folder; empty when nothing internal is in it. */
export function findDistLeaks(dir: string): string[] {
  const problems: string[] = [];
  const seen = walk(dir);

  for (const { path, isDir } of seen) {
    if (isDir) {
      if (INTAKE_SEGMENT.test(path)) problems.push(`intake folder in build output: ${path}`);
      continue;
    }
    if (SOURCE_MAP_FILE.test(path)) problems.push(`source map in build output: ${path}`);
    if (ENV_FILE.test(path) && !isPublicOnlyDevVars(dir, path))
      problems.push(`env file in build output: ${path}`);
    if (KEY_FILE.test(path)) problems.push(`key file in build output: ${path}`);
    if (GUIDE_PDF.test(path)) problems.push(`private guide PDF in build output: ${path}`);
    if (INTAKE_SEGMENT.test(path)) problems.push(`intake file in build output: ${path}`);
    if (!TEXT_FILE.test(path)) continue;

    const body = readFileSync(join(dir, path), 'utf8');
    if (!/\.map$/i.test(path) && SOURCE_MAP_REFERENCE.test(body)) {
      problems.push(`sourceMappingURL reference in ${path}`);
    }
    if (INTAKE_REFERENCE.test(body)) problems.push(`reference to content/intake in ${path}`);
    if (PRIVATE_KEY_BLOCK.test(body)) problems.push(`private key block in ${path}`);
  }

  // Same rule as P1.DS.26, applied to the full output instead of client/ only.
  problems.push(...findDevPageLeaks(dir));
  return [...new Set(problems)];
}

function main(): number {
  const dir = resolve(process.argv[2] ?? DEFAULT_DIR);
  if (!existsSync(dir)) {
    console.error(`No build output at ${dir}. Build with PUBLIC_DEPLOY_ENV=production first.`);
    return 2;
  }
  const problems = findDistLeaks(dir);
  if (problems.length === 0) {
    console.log(
      'Dist leaks check: no source maps, env files, /_dev pages, intake notes or guide PDF.',
    );
    return 0;
  }
  console.error(`Dist leaks check failed (${problems.length}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main());
}
