import { describe, expect, it } from 'vitest';

import { buildSeoMeta, canonicalUrl, type MetaTag, type SeoInput } from '@/lib/seo/meta';

const INDEX = 'index,follow,max-image-preview:large';
const base: SeoInput = { title: 'T', path: '/', envRobots: INDEX };

const find = (tags: MetaTag[], key: string) =>
  tags.find((tag) => tag.name === key || tag.property === key)?.content;

describe('canonicalUrl', () => {
  it('drops query, fragment and trailing slash', () => {
    expect(canonicalUrl('/work?type=app')).toBe('https://lejliczijad.com/work');
    expect(canonicalUrl('/work/avicena/#top')).toBe('https://lejliczijad.com/work/avicena');
    expect(canonicalUrl('/')).toBe('https://lejliczijad.com/');
    expect(canonicalUrl('')).toBe('https://lejliczijad.com/');
  });

  it('drops the file names Astro reports at build time (build.format: file)', () => {
    expect(canonicalUrl('/index.html')).toBe('https://lejliczijad.com/');
    expect(canonicalUrl('/work/index.html')).toBe('https://lejliczijad.com/work');
    expect(canonicalUrl('/about.html')).toBe('https://lejliczijad.com/about');
  });

  it('rejects protocol-relative paths', () => {
    expect(() => canonicalUrl('//evil.example/x')).toThrow();
  });
});

describe('buildSeoMeta: home (website)', () => {
  const seo = buildSeoMeta({
    ...base,
    title: 'Zijad Lejlić — Full-Stack Developer',
    description: 'I build web apps.',
  });

  it('emits description, robots, canonical and hreflang', () => {
    expect(find(seo.meta, 'description')).toBe('I build web apps.');
    expect(find(seo.meta, 'robots')).toBe(INDEX);
    expect(seo.links).toEqual([
      { rel: 'canonical', href: 'https://lejliczijad.com/' },
      { rel: 'alternate', hreflang: 'en', href: 'https://lejliczijad.com/' },
      { rel: 'alternate', hreflang: 'bs', href: 'https://lejliczijad.com/bs' },
      { rel: 'alternate', hreflang: 'x-default', href: 'https://lejliczijad.com/' },
    ]);
  });

  it('emits Open Graph and a summary Twitter card without an image', () => {
    expect(find(seo.meta, 'og:type')).toBe('website');
    expect(find(seo.meta, 'og:url')).toBe('https://lejliczijad.com/');
    expect(find(seo.meta, 'og:site_name')).toBe('Zijad Lejlić');
    expect(find(seo.meta, 'og:locale')).toBe('en_US');
    expect(find(seo.meta, 'og:image')).toBeUndefined();
    expect(find(seo.meta, 'twitter:card')).toBe('summary');
  });
});

describe('buildSeoMeta: locales (P1.SEO.07)', () => {
  const hreflangs = (seo: ReturnType<typeof buildSeoMeta>) =>
    seo.links.filter((link) => link.rel === 'alternate').map((l) => [l.hreflang, l.href]);

  it('emits only x-default for a page that is only in English', () => {
    expect(hreflangs(buildSeoMeta({ ...base, path: '/about' }))).toEqual([
      ['x-default', 'https://lejliczijad.com/about'],
    ]);
  });

  it('lists every locale, self included, and points x-default at the default one', () => {
    const seo = buildSeoMeta({ ...base, path: '/work', locales: ['en', 'de', 'bs'] });
    expect(hreflangs(seo)).toEqual([
      ['en', 'https://lejliczijad.com/work'],
      ['de', 'https://lejliczijad.com/de/work'],
      ['bs', 'https://lejliczijad.com/bs/work'],
      ['x-default', 'https://lejliczijad.com/work'],
    ]);
  });

  it('keeps the same alternates, a self canonical and the right og:locale on a translated page', () => {
    const seo = buildSeoMeta({ ...base, path: '/de/work/', locales: ['en', 'de'] });
    expect(seo.links[0]).toEqual({ rel: 'canonical', href: 'https://lejliczijad.com/de/work' });
    expect(hreflangs(seo)).toEqual([
      ['en', 'https://lejliczijad.com/work'],
      ['de', 'https://lejliczijad.com/de/work'],
      ['x-default', 'https://lejliczijad.com/work'],
    ]);
    expect(find(seo.meta, 'og:locale')).toBe('de_DE');
  });
});

describe('buildSeoMeta: article with image', () => {
  const seo = buildSeoMeta({
    ...base,
    title: 'Post',
    description: 'A post.',
    path: '/blog/web-app-cost/',
    type: 'article',
    image: { src: '/og/blog/web-app-cost.png', alt: 'Cover', width: 1200, height: 630 },
    published: '2026-11-01',
    modified: new Date('2026-11-20T10:00:00Z'),
    tags: ['pricing', 'web-apps'],
  });

  it('uses the normalized canonical and absolute image URLs', () => {
    expect(find(seo.meta, 'og:url')).toBe('https://lejliczijad.com/blog/web-app-cost');
    expect(find(seo.meta, 'og:image')).toBe('https://lejliczijad.com/og/blog/web-app-cost.png');
    expect(find(seo.meta, 'og:image:width')).toBe('1200');
    expect(find(seo.meta, 'og:image:alt')).toBe('Cover');
    expect(find(seo.meta, 'twitter:card')).toBe('summary_large_image');
    expect(find(seo.meta, 'twitter:image:alt')).toBe('Cover');
  });

  it('emits article times and one tag per tag', () => {
    expect(find(seo.meta, 'og:type')).toBe('article');
    expect(find(seo.meta, 'article:published_time')).toBe('2026-11-01');
    expect(find(seo.meta, 'article:modified_time')).toBe('2026-11-20T10:00:00.000Z');
    expect(seo.meta.filter((tag) => tag.property === 'article:tag').map((t) => t.content)).toEqual([
      'pricing',
      'web-apps',
    ]);
  });
});

describe('buildSeoMeta: noindex page', () => {
  const seo = buildSeoMeta({ ...base, title: '404', description: 'Not found.', noindex: true });

  it('forces noindex and skips canonical, social cards and hreflang', () => {
    expect(find(seo.meta, 'robots')).toBe('noindex,nofollow');
    expect(seo.links).toEqual([]);
    expect(seo.meta.map((tag) => tag.property ?? tag.name)).toEqual(['description', 'robots']);
  });
});

describe('buildSeoMeta: environment robots', () => {
  it('passes the preview noindex through but keeps the rest of the tags', () => {
    const seo = buildSeoMeta({ ...base, envRobots: 'noindex,nofollow' });
    expect(find(seo.meta, 'robots')).toBe('noindex,nofollow');
    expect(seo.links[0]).toEqual({ rel: 'canonical', href: 'https://lejliczijad.com/' });
  });
});

describe('buildSeoMeta: validation', () => {
  it('rejects an empty title or description', () => {
    expect(() => buildSeoMeta({ ...base, title: ' ' })).toThrow(/title/);
    expect(() => buildSeoMeta({ ...base, description: '' })).toThrow(/description/);
  });

  it('rejects article fields on a website page', () => {
    expect(() => buildSeoMeta({ ...base, published: '2026-11-01' })).toThrow(/article/);
    expect(() => buildSeoMeta({ ...base, tags: ['x'] })).toThrow(/article/);
  });

  it('rejects an image without alt or with only one dimension', () => {
    expect(() => buildSeoMeta({ ...base, image: { src: '/a.png', alt: ' ' } })).toThrow(/alt/);
    expect(() =>
      buildSeoMeta({ ...base, image: { src: '/a.png', alt: 'A', width: 1200 } }),
    ).toThrow(/width and height/);
  });

  it('rejects a bad date', () => {
    expect(() => buildSeoMeta({ ...base, type: 'article', published: 'yesterday' })).toThrow(
      /ISO 8601/,
    );
  });
});
