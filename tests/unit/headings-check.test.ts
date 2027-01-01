import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  auditBuild,
  headingLevels,
  internalLinks,
  outlineProblems,
  routeOf,
} from '../../scripts/checks/headings';

const dirs: string[] = [];
function dist(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'headings-'));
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

describe('headingLevels', () => {
  it('reads levels in order and ignores scripts, templates and comments', () => {
    const html =
      '<h1 class="a">A</h1><!-- <h2>x</h2> --><script>"<h4>"</script><template><h5>t</h5></template><h2>B</h2><H3>C</H3>';
    expect(headingLevels(html)).toEqual([1, 2, 3]);
  });
});

describe('outlineProblems', () => {
  it('accepts a sound outline, including going back up', () => {
    expect(outlineProblems([1, 2, 3, 3, 2, 3, 2])).toEqual([]);
  });
  it('flags a missing and a repeated h1', () => {
    expect(outlineProblems([2])).toContain('expected exactly one h1, found 0');
    expect(outlineProblems([1, 2, 1])).toContain('expected exactly one h1, found 2');
  });
  it('flags an outline that starts below h1', () => {
    expect(outlineProblems([2, 1])).toContain('outline starts at h2, not h1');
  });
  it('flags a skipped level only when going deeper', () => {
    expect(outlineProblems([1, 3])).toEqual(['skips from h1 to h3 (heading 2)']);
    expect(outlineProblems([1, 2, 3, 2, 2])).toEqual([]);
  });
});

describe('routeOf', () => {
  it('maps built files to routes', () => {
    expect(routeOf('index.html')).toBe('/');
    expect(routeOf('contact.html')).toBe('/contact');
    expect(routeOf('work/index.html')).toBe('/work');
  });
});

describe('internalLinks', () => {
  it('keeps same-site links as routes and drops the rest', () => {
    const html = `
      <a href="/work?type=app#top">w</a> <a href="/about/">a</a>
      <a href="https://lejliczijad.com/process">p</a> <a href="https://lejliczijad.com">h</a>
      <a href="https://example.com/x">out</a> <a href="//cdn.example.com">cdn</a>
      <a href="mailto:a@b.c">m</a> <a href="#main">frag</a> <a href="contact.html">rel</a>`;
    expect(internalLinks(html, 'https://lejliczijad.com')).toEqual([
      '/work',
      '/about',
      '/process',
      '/',
    ]);
  });
});

describe('auditBuild', () => {
  const page = (links: string[], body = '<h1>T</h1>') =>
    `<body>${body}${links.map((href) => `<a href="${href}">l</a>`).join('')}</body>`;

  it('passes a linked, well-formed site', () => {
    const dir = dist({
      'index.html': page(['/contact']),
      'contact.html': page(['/']),
      '404.html': '<h2>no h1 here</h2>',
      '_dev/ui.html': '<h3>dev</h3>',
    });
    expect(auditBuild(dir)).toEqual([]);
  });

  it('reports outline problems per page', () => {
    const dir = dist({
      'index.html': page(['/contact']),
      'contact.html': page(['/'], '<h1>A</h1><h1>B</h1><h4>C</h4>'),
    });
    expect(auditBuild(dir)).toEqual([
      '/contact: expected exactly one h1, found 2',
      '/contact: skips from h1 to h4 (heading 3)',
    ]);
  });

  it('reports an orphan page; self links and links from the 404 page do not count', () => {
    const dir = dist({
      'index.html': page([]),
      'lonely.html': page(['/lonely']),
      '404.html': page(['/lonely']),
    });
    expect(auditBuild(dir)).toEqual(['/lonely: orphan page, no internal link from another page']);
  });

  it('lets a page that is not published yet be an orphan, but still audits its headings', () => {
    const dir = dist({
      'index.html': page([]),
      'soon.html': page(['/'], '<h1>A</h1><h1>B</h1>'),
    });
    expect(auditBuild(dir, new Set(['/soon']))).toEqual([
      '/soon: expected exactly one h1, found 2',
    ]);
  });
});
