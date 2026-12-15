import { describe, expect, it } from 'vitest';

import { routeOf } from '../../scripts/checks/lhci';
import {
  CSS_BUDGET_BYTES,
  fontPreloads,
  inlineStyles,
  problemsOf,
  stylesheetUrls,
} from '../../scripts/checks/page-budgets';

describe('page markup readers', () => {
  const html = [
    '<link rel="preload" href="/_astro/a.woff2" as="font" type="font/woff2" crossorigin>',
    '<link rel="preload" href="/_astro/hero.avif" as="image">',
    '<link rel="stylesheet" href="/_astro/a.css">',
    '<link href="/_astro/b.css" rel="stylesheet">',
    '<link rel="icon" href="/favicon.svg">',
    '<style>body{margin:0}</style>',
  ].join('');

  it('reads stylesheet links whatever the attribute order', () => {
    expect(stylesheetUrls(html)).toEqual(['/_astro/a.css', '/_astro/b.css']);
  });

  it('reads only font preloads', () => {
    expect(fontPreloads(html)).toEqual(['/_astro/a.woff2']);
  });

  it('reads inline styles', () => {
    expect(inlineStyles(html)).toEqual(['body{margin:0}']);
  });
});

describe('problemsOf', () => {
  const ok = { page: 'index.html', cssGzipBytes: 9000, fontCount: 2, fontBytes: 43000 };

  it('accepts a page within budget', () => {
    expect(problemsOf(ok)).toEqual([]);
  });

  it('flags CSS, font count and font weight separately', () => {
    expect(problemsOf({ ...ok, cssGzipBytes: CSS_BUDGET_BYTES + 1 })).toHaveLength(1);
    expect(problemsOf({ ...ok, fontCount: 4 })).toHaveLength(1);
    expect(problemsOf({ ...ok, fontBytes: 91 * 1024 })).toHaveLength(1);
  });
});

describe('routeOf (Lighthouse page list)', () => {
  it('maps built files to routes without trailing slashes', () => {
    expect(routeOf('index.html')).toBe('/');
    expect(routeOf('contact.html')).toBe('/contact');
    expect(routeOf('lab/face-scan-explained.html')).toBe('/lab/face-scan-explained');
    expect(routeOf('work/index.html')).toBe('/work');
  });
});
