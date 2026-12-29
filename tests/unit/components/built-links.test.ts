import { describe, expect, it } from 'vitest';

import { builtLinks } from '@/components/layout/built-links';
import { FOOTER_NAV, LEGAL_NAV, PRIMARY_NAV } from '@/data/nav';

const hrefs = (files?: readonly string[]): string[] =>
  builtLinks([...PRIMARY_NAV, ...FOOTER_NAV, ...LEGAL_NAV], files).map((link) => link.href);

describe('builtLinks', () => {
  it('drops pages that are not built and keeps paginated index routes', () => {
    expect(hrefs(['/src/pages/blog/[...page].astro', '/src/pages/work/index.astro'])).toEqual([
      '/work',
      '/blog',
    ]);
  });

  it('keeps every built page of this repo', () => {
    expect(hrefs()).toEqual(
      expect.arrayContaining(['/work', '/services', '/about', '/process', '/blog', '/lab', '/faq']),
    );
  });
});
