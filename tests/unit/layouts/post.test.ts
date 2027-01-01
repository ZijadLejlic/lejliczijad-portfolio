import { describe, expect, it } from 'vitest';

import {
  articlesLinkingTo,
  linkedPaths,
  MIN_TOC_ITEMS,
  WORDS_PER_MINUTE,
  countReadableWords,
  formatPostDate,
  isPublishedPost,
  postBreadcrumbs,
  postDateTime,
  postGraph,
  postPath,
  readingMinutes,
  relatedPosts,
  showUpdated,
  tocItems,
} from '@/layouts/post';

// Article template rules (P2.BLOG.02, prd.md §7.8).
describe('post paths and publishing', () => {
  it('builds the path and the breadcrumb trail', () => {
    expect(postPath('web-app-cost')).toBe('/blog/web-app-cost');
    expect(postBreadcrumbs('A title', 'a-title')).toEqual([
      { name: 'Blog', path: '/blog' },
      { name: 'A title', path: '/blog/a-title' },
    ]);
  });

  it('hides drafts in production only', () => {
    expect(isPublishedPost({ draft: true }, true)).toBe(false);
    expect(isPublishedPost({ draft: true }, false)).toBe(true);
    expect(isPublishedPost({ draft: false }, true)).toBe(true);
  });
});

describe('reading time', () => {
  it('counts words and skips code, imports and markup', () => {
    const source = [
      "import Thing from '@/components/Thing.astro';",
      '',
      'One two **three** [four five](https://example.com).',
      '',
      '```ts',
      'const ignored = many + words + inside + code;',
      '```',
      '',
      '<Thing prop="x" />',
      '- six',
    ].join('\n');
    expect(countReadableWords(source)).toBe(6);
  });

  it('rounds up to whole minutes and never goes below one', () => {
    expect(readingMinutes('')).toBe(1);
    expect(readingMinutes('word '.repeat(WORDS_PER_MINUTE))).toBe(1);
    expect(readingMinutes('word '.repeat(WORDS_PER_MINUTE + 1))).toBe(2);
  });
});

describe('dates', () => {
  it('formats a plain day in US English, in UTC', () => {
    expect(formatPostDate(new Date('2026-12-01'))).toBe('Dec 1, 2026');
    expect(postDateTime(new Date('2026-12-01'))).toBe('2026-12-01');
  });

  it('shows "Updated" only for a later day', () => {
    const published = new Date('2026-12-01');
    expect(showUpdated(published, undefined)).toBe(false);
    expect(showUpdated(published, new Date('2026-12-01'))).toBe(false);
    expect(showUpdated(published, new Date('2026-12-02'))).toBe(true);
  });
});

describe('table of contents', () => {
  const h = (depth: number, text: string) => ({ depth, slug: text.toLowerCase(), text });

  it('keeps ## and ### in order and drops the rest', () => {
    const items = tocItems([h(1, 'Title'), h(2, 'One'), h(3, 'Two'), h(4, 'Deep'), h(2, 'Three')]);
    expect(items.map((i) => [i.depth, i.text])).toEqual([
      [2, 'One'],
      [3, 'Two'],
      [2, 'Three'],
    ]);
  });

  it(`is empty below ${MIN_TOC_ITEMS} items`, () => {
    expect(tocItems([h(2, 'One'), h(2, 'Two')])).toEqual([]);
    expect(tocItems([])).toEqual([]);
  });
});

describe('related posts', () => {
  const post = (slug: string, tags: string[], day: number) => ({
    slug,
    tags,
    publishedAt: new Date(Date.UTC(2026, 10, day)),
  });
  const current = post('current', ['a', 'b'], 20);

  it('puts shared tags first, newest first among equals, and leaves the current post out', () => {
    const all = [
      current,
      post('none-new', ['z'], 19),
      post('one-old', ['a'], 1),
      post('two', ['a', 'b'], 2),
      post('one-new', ['b'], 10),
    ];
    expect(relatedPosts(all, current).map((p) => p.slug)).toEqual(['two', 'one-new', 'one-old']);
  });

  it('fills with posts that share no tag and honors max', () => {
    const all = [current, post('x', ['z'], 1), post('y', ['z'], 2)];
    expect(relatedPosts(all, current).map((p) => p.slug)).toEqual(['y', 'x']);
    expect(relatedPosts(all, current, 1)).toHaveLength(1);
    expect(relatedPosts([current], current)).toEqual([]);
  });
});

describe('articlesLinkingTo', () => {
  const entry = (slug: string, day: number, body?: string) => ({
    data: { slug, publishedAt: new Date(Date.UTC(2027, 0, day)) },
    body,
  });

  it('reads the internal links of a body without query and fragment', () => {
    const body = '[a](/work/avicena#results) [b](/services/seo) [c](https://example.com/work/x)';
    expect([...linkedPaths(body)]).toEqual(['/work/avicena', '/services/seo']);
  });

  it('returns the newest posts that link to the exact path', () => {
    const entries = [
      entry('old', 1, '[Avicena](/work/avicena)'),
      entry('new', 9, '[Avicena](/work/avicena)'),
      entry('other', 5, '[Other](/work/avicena-two)'),
      entry('empty', 6),
    ];
    const slugs = (max?: number) =>
      articlesLinkingTo(entries, '/work/avicena', max).map((post) => post.slug);
    expect(slugs()).toEqual(['new', 'old']);
    expect(slugs(1)).toEqual(['new']);
  });
});

describe('post JSON-LD', () => {
  it('has a BlogPosting by the site owner with both dates, linked to its WebPage', () => {
    const graph = postGraph({
      slug: 'demo',
      title: 'Demo',
      description: 'Demo description.',
      publishedAt: new Date('2026-12-01'),
      updatedAt: new Date('2026-12-10'),
      tags: ['web-apps'],
      keywords: ['web-apps', 'cost'],
    });
    const nodes = graph['@graph'];
    const posting = nodes.find((n) => n['@type'] === 'BlogPosting');
    expect(posting).toMatchObject({
      headline: 'Demo',
      datePublished: expect.stringMatching(/^2026-12-01/),
      dateModified: expect.stringMatching(/^2026-12-10/),
      keywords: 'web-apps, cost',
      inLanguage: 'en-US',
      author: { '@id': 'https://lejliczijad.com/#person' },
      publisher: { '@id': 'https://lejliczijad.com/#person' },
      mainEntityOfPage: { '@id': 'https://lejliczijad.com/blog/demo#webpage' },
    });
    expect(posting?.image).toEqual([expect.stringMatching(/^https:\/\/lejliczijad\.com\/.+/)]);
    expect(nodes.map((n) => n['@type'])).toEqual(
      expect.arrayContaining(['WebSite', 'Person', 'BreadcrumbList', 'WebPage']),
    );
  });
});
