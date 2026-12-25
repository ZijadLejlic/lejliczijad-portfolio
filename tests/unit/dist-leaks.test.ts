import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { findDistLeaks } from '../../scripts/checks/dist-leaks';

const dirs: string[] = [];
function dist(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'dist-leaks-'));
  dirs.push(dir);
  for (const [name, body] of Object.entries(files)) {
    const full = join(dir, name);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, body);
  }
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('findDistLeaks', () => {
  it('passes a clean build', () => {
    const dir = dist({
      'client/index.html': '<a href="/contact">Contact</a>',
      'client/_astro/app.js': 'export {}',
      'client/_headers': '/*\n  X-Frame-Options: DENY',
      'server/entry.mjs': 'export default {}',
      // Written by the Cloudflare adapter; public values only.
      'server/.dev.vars': 'PUBLIC_SITE_URL=https://lejliczijad.com\nPUBLIC_DEPLOY_ENV=production\n',
    });
    expect(findDistLeaks(dir)).toEqual([]);
  });

  it('flags the private guide PDF anywhere in the output', () => {
    const dir = dist({ 'client/guide/web-app-cost-guide-2027-print.pdf': '%PDF-1.4' });
    expect(findDistLeaks(dir)).toEqual([
      'private guide PDF in build output: client/guide/web-app-cost-guide-2027-print.pdf',
    ]);
  });

  it('flags a server .dev.vars that holds anything but PUBLIC_ values', () => {
    const dir = dist({ 'server/.dev.vars': 'PUBLIC_SITE_URL=x\nRESEND_API_KEY=abc\n' });
    expect(findDistLeaks(dir)).toContain('env file in build output: server/.dev.vars');
  });

  it('flags source map files and sourceMappingURL references', () => {
    const dir = dist({
      'client/_astro/app.js': 'export {}\n//# sourceMappingURL=app.js.map',
      'client/_astro/app.js.map': '{}',
      'server/chunks/a.css': '/*# sourceMappingURL=a.css.map */',
    });
    expect(findDistLeaks(dir)).toEqual(
      expect.arrayContaining([
        'source map in build output: client/_astro/app.js.map',
        'sourceMappingURL reference in client/_astro/app.js',
        'sourceMappingURL reference in server/chunks/a.css',
      ]),
    );
  });

  it('flags env, secret and key files', () => {
    const dir = dist({
      'client/.env': 'A=1',
      'server/.dev.vars': 'B=2',
      'client/.env.production': 'C=3',
      'client/cert.pem': 'x',
      'client/notes.txt': '-----BEGIN PRIVATE KEY-----\nabc',
    });
    expect(findDistLeaks(dir)).toEqual(
      expect.arrayContaining([
        'env file in build output: client/.env',
        'env file in build output: server/.dev.vars',
        'env file in build output: client/.env.production',
        'key file in build output: client/cert.pem',
        'private key block in client/notes.txt',
      ]),
    );
  });

  it('flags /_dev pages anywhere in the output', () => {
    const dir = dist({
      'client/_dev/ui.html': '<p>x</p>',
      'client/index.html': '<a href="/_dev/ui">',
    });
    const problems = findDistLeaks(dir);
    expect(problems).toContain('folder in build output: client/_dev');
    expect(problems).toContain('reference to /_dev/ in client/index.html');
  });

  it('flags intake notes by path and by reference', () => {
    const dir = dist({
      'client/content/intake/avicena.md': 'notes',
      'client/about.html': '<p>see content/intake/avicena.md</p>',
    });
    expect(findDistLeaks(dir)).toEqual(
      expect.arrayContaining([
        'intake folder in build output: client/content/intake',
        'intake file in build output: client/content/intake/avicena.md',
        'reference to content/intake in client/about.html',
      ]),
    );
  });
});
