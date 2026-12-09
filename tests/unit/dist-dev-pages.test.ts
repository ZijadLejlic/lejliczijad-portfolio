import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { findDevPageLeaks } from '../../scripts/checks/dist-dev-pages';

const dirs: string[] = [];
function dist(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'dist-dev-'));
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

describe('findDevPageLeaks', () => {
  it('passes a build without dev pages', () => {
    const dir = dist({
      'index.html': '<a href="/contact">Contact</a>',
      'sitemap-0.xml': '<loc>https://lejliczijad.com/</loc>',
      '_astro/app.js': 'export {}',
    });
    expect(findDevPageLeaks(dir)).toEqual([]);
  });

  it('flags a _dev folder and a _dev html file', () => {
    expect(findDevPageLeaks(dist({ '_dev/ui.html': '<p>x</p>' }))).toContain(
      'folder in build output: _dev',
    );
    expect(findDevPageLeaks(dist({ '_dev.html': '<p>x</p>' }))).toContain(
      'file in build output: _dev.html',
    );
  });

  it('flags a /_dev/ link in a page or the sitemap', () => {
    const dir = dist({
      'index.html': '<a href="/_dev/ui">UI</a>',
      'sitemap-0.xml': '<loc>https://lejliczijad.com/_dev/ui</loc>',
    });
    expect(findDevPageLeaks(dir)).toEqual(
      expect.arrayContaining([
        'reference to /_dev/ in index.html',
        'reference to /_dev/ in sitemap-0.xml',
      ]),
    );
  });
});
