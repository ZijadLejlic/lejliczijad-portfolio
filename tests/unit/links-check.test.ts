import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { LinkState, type LinkResult } from 'linkinator';
import { afterEach, describe, expect, it } from 'vitest';

import {
  brokenLinks,
  fileFor,
  isInternal,
  isEstimateTypeFragment,
  PENDING_ROUTES,
  stalePending,
} from '../../scripts/checks/links';

const dirs: string[] = [];
function dist(files: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'links-'));
  dirs.push(dir);
  for (const name of files) {
    const full = join(dir, name);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, '<!doctype html>');
  }
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const broken = (url: string, parent?: string, status = 404): LinkResult => ({
  url,
  parent,
  status,
  state: LinkState.BROKEN,
});

describe('isInternal', () => {
  it('treats the local server, the own origin and disk paths as internal', () => {
    expect(isInternal('http://127.0.0.1:4399/work')).toBe(true);
    expect(isInternal('https://lejliczijad.com/work')).toBe(true);
    expect(isInternal('C:\\site\\dist\\client')).toBe(true);
    expect(isInternal('mailto:a@b.co')).toBe(true);
  });
  it('treats other hosts as external', () => {
    expect(isInternal('https://github.com/x')).toBe(false);
    expect(isInternal('https://lejliczijad.com.evil.test/')).toBe(false);
  });
});

describe('brokenLinks', () => {
  const links = [
    broken('http://127.0.0.1:4399/gone', 'http://127.0.0.1:4399/work'),
    broken('http://127.0.0.1:4399/gone', 'http://127.0.0.1:4399/work'),
    broken('http://127.0.0.1:4399/about', 'http://127.0.0.1:4399/'),
    broken('https://example.com/dead', undefined, 500),
    { url: 'http://127.0.0.1:4399/ok', state: LinkState.OK, status: 200 },
  ];
  it('reports internal failures once each, with the page that links to them', () => {
    expect(brokenLinks(links, false)).toEqual([
      '/gone [404] (linked from /work)',
      '/about [404] (linked from /)',
    ]);
  });
  it('reports only external failures in external mode', () => {
    expect(brokenLinks(links, true)).toEqual(['https://example.com/dead [500]']);
  });
  it('leaves out pending routes, with or without a fragment', () => {
    const withFragment = [...links, broken('http://127.0.0.1:4399/about#team', '/')];
    expect(brokenLinks(withFragment, false, '', ['/about'])).toEqual([
      '/gone [404] (linked from /work)',
    ]);
  });
});

describe('fileFor', () => {
  it('prefers the page over a folder of the same name, like the host does', () => {
    const dir = dist(['lab.html', 'lab/face.html', 'index.html']);
    expect(fileFor(dir, '/lab')).toBe(join(dir, 'lab.html'));
    expect(fileFor(dir, '/lab/face')).toBe(join(dir, 'lab', 'face.html'));
    expect(fileFor(dir, '/')).toBe(join(dir, 'index.html'));
    expect(fileFor(dir, '/missing')).toBeUndefined();
  });
  it('never leaves the build folder', () => {
    const dir = dist(['index.html']);
    expect(fileFor(dir, '/../secret')).toBeUndefined();
    expect(fileFor(dir, '/%2e%2e/secret')).toBeUndefined();
  });
});

describe('stalePending', () => {
  it('flags a pending route that is built', () => {
    const dir = dist(['about.html']);
    expect(stalePending(dir, ['/about', '/blog'])).toEqual([
      '/about is built now: remove it from PENDING_ROUTES',
    ]);
  });
  it('lists routes in the form the links use', () => {
    for (const route of PENDING_ROUTES) expect(route).toMatch(/^\/[a-z-]+(\/[a-z-]+)*$/);
  });
});

describe('isEstimateTypeFragment', () => {
  it('recognizes only supported project types on the internal calculator', () => {
    const url = 'http://127.0.0.1:4399/estimate#type=web-app';
    expect(isEstimateTypeFragment('type=web-app', url)).toBe(true);
    expect(isEstimateTypeFragment('type=unknown', url)).toBe(false);
    expect(isEstimateTypeFragment('missing-anchor', url)).toBe(false);
    expect(isEstimateTypeFragment('type=web-app', 'http://localhost/work')).toBe(false);
    expect(isEstimateTypeFragment('type=web-app', 'https://example.org/estimate')).toBe(false);
  });
});
