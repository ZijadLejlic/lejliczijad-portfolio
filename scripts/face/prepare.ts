// Face scan cleanup runner (P1.FACE.01, tech.md §7.4). Finds Blender and runs
// scripts/face/prepare.py headless on the raw scan, writing face.clean.glb and a JSON report.
//
// Usage: pnpm face:prepare [-- --input <glb> --output <glb> --cut-below 0.35 ...]
//   Defaults: --input content/intake/_raw/scan.glb, --output content/intake/_raw/face.clean.glb.
//   Every other flag goes to prepare.py unchanged (see its --help).
//   Blender: $BLENDER, else `blender` on PATH, else /Applications/Blender.app.
// Exit codes: 0 = written, 1 = Blender missing, bad paths, or prepare.py failed.
//
// The scan is biometric data (docs/face-scan-guide.md §10). Inside this repo the output may only
// go under content/intake/ (a private, git-ignored repo); anywhere else in the repo is refused, so
// a cleaned head can never be committed by accident. Paths outside the repo (tests) are allowed.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const DEFAULT_INPUT = 'content/intake/_raw/scan.glb';
export const DEFAULT_OUTPUT = 'content/intake/_raw/face.clean.glb';
export const PRIVATE_DIR = 'content/intake';
export const MAC_BLENDER = '/Applications/Blender.app/Contents/MacOS/Blender';
const SCRIPT = join(REPO_ROOT, 'scripts/face/prepare.py');

/** Value of `--name value` or `--name=value`, if present. */
export function flagValue(args: readonly string[], name: string): string | undefined {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === name) return args[i + 1];
    if (arg?.startsWith(`${name}=`)) return arg.slice(name.length + 1);
  }
  return undefined;
}

/** Arguments without `--name value` / `--name=value`. */
export function withoutFlag(args: readonly string[], name: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === name) {
      i += 1;
    } else if (arg !== undefined && !arg.startsWith(`${name}=`)) {
      out.push(arg);
    }
  }
  return out;
}

/** True if `path` is outside the repo or inside its private content/intake/ folder. */
export function isPrivateOutput(path: string, repoRoot: string = REPO_ROOT): boolean {
  const fromRepo = relative(repoRoot, resolve(path));
  const outsideRepo = fromRepo.startsWith('..') || isAbsolute(fromRepo);
  if (outsideRepo) return true;
  const fromPrivate = relative(join(repoRoot, PRIVATE_DIR), resolve(path));
  return fromPrivate !== '' && !fromPrivate.startsWith('..') && !isAbsolute(fromPrivate);
}

/** Binary names to look for on PATH; Windows installs `blender.exe`. */
export function blenderNames(platform: NodeJS.Platform = process.platform): string[] {
  return platform === 'win32' ? ['blender.exe', 'blender'] : ['blender'];
}

/** First Blender binary that exists: $BLENDER, then PATH, then the macOS app bundle. */
export function findBlender(
  env: NodeJS.ProcessEnv = process.env,
  exists: (path: string) => boolean = existsSync,
  platform: NodeJS.Platform = process.platform,
): string | undefined {
  if (env.BLENDER) return exists(env.BLENDER) ? env.BLENDER : undefined;
  for (const dir of (env.PATH ?? '').split(delimiter).filter(Boolean)) {
    for (const name of blenderNames(platform)) {
      const candidate = join(dir, name);
      if (exists(candidate)) return candidate;
    }
  }
  return exists(MAC_BLENDER) ? MAC_BLENDER : undefined;
}

/** Blender command line: background, no user prefs or add-ons, non-zero exit on a Python error. */
export function blenderArgs(input: string, output: string, rest: readonly string[]): string[] {
  return [
    '--background',
    '--factory-startup',
    '--python-exit-code',
    '1',
    '--python',
    SCRIPT,
    '--',
    '--input',
    input,
    '--output',
    output,
    ...rest,
  ];
}

function main(argv: readonly string[]): number {
  const input = resolve(REPO_ROOT, flagValue(argv, '--input') ?? DEFAULT_INPUT);
  const output = resolve(REPO_ROOT, flagValue(argv, '--output') ?? DEFAULT_OUTPUT);
  const rest = withoutFlag(withoutFlag(argv, '--input'), '--output');

  if (!existsSync(input)) {
    console.error(`face:prepare: input not found: ${input}`);
    console.error(`Clone the private intake repo into ${PRIVATE_DIR}/ (README) or pass --input.`);
    return 1;
  }
  if (!isPrivateOutput(output)) {
    console.error(`face:prepare: refusing to write biometric data to ${output}`);
    console.error(`Inside this repo the output must be under ${PRIVATE_DIR}/.`);
    return 1;
  }
  const blender = findBlender();
  if (!blender) {
    console.error('face:prepare: Blender not found. Install it (brew install --cask blender)');
    console.error('or point $BLENDER at the binary.');
    return 1;
  }

  const result = spawnSync(blender, blenderArgs(input, output, rest), { stdio: 'inherit' });
  if (result.error) {
    console.error(`face:prepare: could not start Blender: ${result.error.message}`);
    return 1;
  }
  if (result.status !== 0 || !existsSync(output)) {
    console.error(`face:prepare: prepare.py failed (exit ${String(result.status)})`);
    return 1;
  }
  console.log(`face:prepare: wrote ${relative(REPO_ROOT, output)}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // pnpm passes a literal `--` before forwarded flags; it is not an argument for us.
  process.exitCode = main(process.argv.slice(2).filter((arg) => arg !== '--'));
}
