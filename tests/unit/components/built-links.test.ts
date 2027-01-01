import { describe, expect, it } from 'vitest';

import { builtLinks } from '@/components/layout/built-links';
import { FOOTER_NAV, LEGAL_NAV, PRIMARY_NAV } from '@/data/nav';

const hrefs = (files?: readonly string[], hasPosts = true): string[] =>
  builtLinks([...FOOTER_NAV, ...LEGAL_NAV], files, hasPosts).map((link) => link.href);

describe('builtLinks', () => {
  it('shows Estimate instead of Blog in the primary navigation and preserves the footer', () => {
    expect(builtLinks(PRIMARY_NAV).map((link) => link.href)).toEqual([
      '/work',
      '/services',
      '/about',
      '/process',
      '/estimate',
    ]);
    expect(FOOTER_NAV.map((link) => link.href)).toEqual([
      '/work',
      '/services',
      '/about',
      '/process',
      '/blog',
      '/lab',
      '/estimate',
      '/resume',
      '/faq',
      '/guide/web-app-cost',
      '/contact',
    ]);
  });

  it('drops pages that are not built and keeps paginated index routes', () => {
    expect(hrefs(['/src/pages/blog/[...page].astro', '/src/pages/work/index.astro'])).toEqual([
      '/work',
      '/blog',
    ]);
  });

  it('hides Blog until there is a published article', () => {
    expect(hrefs(undefined, false)).not.toContain('/blog');
  });

  it('keeps every built page of this repo', () => {
    expect(hrefs()).toEqual(
      expect.arrayContaining(['/work', '/services', '/about', '/process', '/blog', '/lab', '/faq']),
    );
  });
});
