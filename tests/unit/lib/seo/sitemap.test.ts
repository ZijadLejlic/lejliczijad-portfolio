import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  isSitemapPage,
  lastmodFor,
  pathnameOf,
  serializeSitemapItem,
  sourceCandidates,
  type GitDate,
} from '@/lib/seo/sitemap';

const url = (path: string) => `https://lejliczijad.com${path}`;

describe('pathnameOf', () => {
  it('reduces Astro file-format URLs to the canonical path', () => {
    expect(pathnameOf(url('/'))).toBe('/');
    expect(pathnameOf(url('/index.html'))).toBe('/');
    expect(pathnameOf(url('/about.html'))).toBe('/about');
    expect(pathnameOf(url('/work/avicena/'))).toBe('/work/avicena');
    expect(pathnameOf(url('/blog/index.html'))).toBe('/blog');
  });
});

describe('isSitemapPage', () => {
  it('lists the blog only once it has a published article', () => {
    expect(isSitemapPage(url('/blog'), false)).toBe(false);
    expect(isSitemapPage(url('/blog'), true)).toBe(true);
  });

  it('keeps indexable pages', () => {
    for (const path of ['/', '/about', '/work', '/work/avicena', '/blog/some-post']) {
      expect(isSitemapPage(url(path))).toBe(true);
    }
  });

  it('drops 404, dev pages and API routes', () => {
    for (const path of ['/404', '/404.html', '/_dev/ui', '/_dev/transitions/one', '/api/health']) {
      expect(isSitemapPage(url(path))).toBe(false);
    }
  });

  it('does not drop a page that only starts with the same letters', () => {
    expect(isSitemapPage(url('/api-design'))).toBe(true);
    expect(isSitemapPage(url('/404-tips'))).toBe(true);
  });
});

describe('sourceCandidates', () => {
  it('maps the home page to its single file', () => {
    expect(sourceCandidates('/')).toEqual(['src/pages/index.astro']);
  });

  it('maps a static page to its page file', () => {
    expect(sourceCandidates('/about')).toContain('src/pages/about.astro');
  });

  it('maps a content page to its dynamic route and its collection entry', () => {
    const paths = sourceCandidates('/work/avicena');
    expect(paths).toContain('src/pages/work/[slug].astro');
    expect(paths).toContain('src/content/projects/avicena');
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('maps a listing to its collection folder', () => {
    expect(sourceCandidates('/blog')).toContain('src/content/posts');
  });
});

describe('lastmodFor', () => {
  it('returns a UTC ISO datetime and passes the page sources to git', () => {
    let seen: readonly string[] = [];
    const git: GitDate = (paths) => {
      seen = paths;
      return '2026-11-29T18:03:02+01:00';
    };
    expect(lastmodFor(url('/about.html'), git)).toBe('2026-11-29T17:03:02.000Z');
    expect(seen).toContain('src/pages/about.astro');
  });

  it('is undefined when git knows nothing or returns garbage', () => {
    expect(lastmodFor(url('/about'), () => undefined)).toBeUndefined();
    expect(lastmodFor(url('/about'), () => 'not a date')).toBeUndefined();
  });
});

describe('serializeSitemapItem', () => {
  it('adds lastmod when known and leaves the item alone otherwise', () => {
    const item = { url: url('/about'), changefreq: 'weekly' };
    expect(serializeSitemapItem(item, () => '2026-01-02T00:00:00Z')).toEqual({
      ...item,
      lastmod: '2026-01-02T00:00:00.000Z',
    });
    expect(serializeSitemapItem(item, () => undefined)).toBe(item);
  });
});

// A page that sets `noindex` must not be in the sitemap. The sitemap filter only knows the
// excluded paths, so this fails when someone adds a noindex page without excluding it.
describe('noindex pages', () => {
  const pagesDir = join(process.cwd(), 'src/pages');

  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? walk(full) : [full];
    });
  }

  // /blog is noindex only while there is no published article, which is when it must be left out.
  it('are all excluded from the sitemap', () => {
    const noindexPages = walk(pagesDir)
      .filter((file) => file.endsWith('.astro') && /\bnoindex\b/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(pagesDir, file).split(sep).join('/'))
      .map((file) => `/${file.replace(/\.astro$/, '').replace(/\/(index|\[\.\.\.page\])$/, '')}`);
    for (const path of noindexPages) {
      expect(isSitemapPage(url(path), false), `${path} is noindex but listed in the sitemap`).toBe(
        false,
      );
    }
  });
});
