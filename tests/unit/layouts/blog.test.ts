import { describe, expect, it } from 'vitest';

import {
  BLOG_COPY,
  POSTS_PER_PAGE,
  blogPagePath,
  listingBreadcrumbs,
  listingGraph,
  listingMeta,
  listingPath,
  pageParam,
  paginate,
  postsWithTag,
  sortPosts,
  tagCounts,
  tagPagePath,
} from '@/layouts/blog';
import { META_DESCRIPTION_MAX, META_DESCRIPTION_MIN, META_TITLE_MAX } from '@/layouts/lab';

// Blog listing rules (P2.BLOG.01, prd.md §7.8).
const day = (iso: string) => new Date(iso);

describe('order', () => {
  it('sorts newest first and breaks ties by slug, without touching the input', () => {
    const input = [
      { slug: 'b', publishedAt: day('2026-01-02') },
      { slug: 'c', publishedAt: day('2026-03-01') },
      { slug: 'a', publishedAt: day('2026-01-02') },
    ];
    expect(sortPosts(input).map((post) => post.slug)).toEqual(['c', 'a', 'b']);
    expect(input.map((post) => post.slug)).toEqual(['b', 'c', 'a']);
  });
});

describe('pagination', () => {
  it('uses twelve posts a page', () => {
    expect(POSTS_PER_PAGE).toBe(12);
  });

  it('keeps one empty page for an empty blog', () => {
    expect(paginate([])).toEqual([{ page: 1, totalPages: 1, items: [] }]);
  });

  it('splits 25 posts into 12, 12 and 1', () => {
    const pages = paginate(Array.from({ length: 25 }, (_, index) => index));
    expect(pages.map((page) => page.items.length)).toEqual([12, 12, 1]);
    expect(pages.map((page) => page.page)).toEqual([1, 2, 3]);
    expect(pages.every((page) => page.totalPages === 3)).toBe(true);
  });

  it('does not add an empty page after exactly 12 posts', () => {
    expect(paginate(Array.from({ length: 12 }, (_, index) => index))).toHaveLength(1);
  });
});

describe('paths', () => {
  it('puts page 1 at the root and later pages under /page/<n>', () => {
    expect(blogPagePath(1)).toBe('/blog');
    expect(blogPagePath(2)).toBe('/blog/page/2');
    expect(tagPagePath('web-apps', 1)).toBe('/blog/tag/web-apps');
    expect(tagPagePath('web-apps', 3)).toBe('/blog/tag/web-apps/page/3');
    expect(listingPath({ page: 2 })).toBe('/blog/page/2');
    expect(listingPath({ tag: 'booking', page: 1 })).toBe('/blog/tag/booking');
  });

  it('gives the route parameter: none for page 1', () => {
    expect(pageParam(1)).toBeUndefined();
    expect(pageParam(2)).toBe('page/2');
  });
});

describe('tags', () => {
  const posts = [
    { tags: ['web-apps', 'booking'] },
    { tags: ['web-apps'] },
    { tags: ['demo'] },
    { tags: ['booking', 'web-apps'] },
  ];

  it('counts tags: most used first, then alphabetical', () => {
    expect(tagCounts(posts)).toEqual([
      { tag: 'web-apps', count: 3 },
      { tag: 'booking', count: 2 },
      { tag: 'demo', count: 1 },
    ]);
    expect(tagCounts([])).toEqual([]);
  });

  it('keeps only the posts with the tag', () => {
    expect(postsWithTag(posts, 'booking')).toHaveLength(2);
    expect(postsWithTag(posts, 'nope')).toEqual([]);
  });
});

describe('breadcrumbs', () => {
  it('ends in the current page', () => {
    expect(listingBreadcrumbs({ page: 1 })).toEqual([{ name: 'Blog', path: '/blog' }]);
    expect(listingBreadcrumbs({ page: 2 })).toEqual([
      { name: 'Blog', path: '/blog' },
      { name: 'Page 2', path: '/blog/page/2' },
    ]);
    expect(listingBreadcrumbs({ tag: 'booking', page: 2 })).toEqual([
      { name: 'Blog', path: '/blog' },
      { name: 'booking', path: '/blog/tag/booking' },
      { name: 'Page 2', path: '/blog/tag/booking/page/2' },
    ]);
  });
});

describe('meta', () => {
  it('fits tech.md §12.1 on the index and on tag pages', () => {
    for (const meta of [
      listingMeta({ page: 1 }),
      listingMeta({ page: 12 }),
      listingMeta({ tag: 'web-apps', page: 1 }),
      listingMeta({ tag: 'a-rather-long-topic-name', page: 10 }),
    ]) {
      expect(meta.title.length).toBeLessThanOrEqual(META_TITLE_MAX);
      expect(meta.description.length).toBeGreaterThanOrEqual(META_DESCRIPTION_MIN);
      expect(meta.description.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    }
  });

  it('gives every page its own title', () => {
    expect(listingMeta({ page: 2 }).title).not.toBe(listingMeta({ page: 1 }).title);
    expect(listingMeta({ tag: 'booking', page: 1 }).title).not.toBe(listingMeta({ page: 1 }).title);
  });

  it('has copy for the empty states', () => {
    expect(BLOG_COPY.empty).not.toMatch(/TODO/);
  });
});

describe('JSON-LD', () => {
  it('is a CollectionPage with a breadcrumb of the same page', () => {
    const graph = JSON.stringify(listingGraph({ tag: 'booking', page: 2 }));
    expect(graph).toContain('"CollectionPage"');
    expect(graph).toContain('/blog/tag/booking/page/2');
    expect(graph).toContain('BreadcrumbList');
  });
});
