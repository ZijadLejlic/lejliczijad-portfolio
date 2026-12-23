import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { KEYWORD_MAP } from '@/data/keyword-map';

const MAX_SECONDARY = 5;
const normalize = (keyword: string) => keyword.trim().toLowerCase();

/** `seo.keywords` of a project, read from its front matter without a YAML dependency. */
function projectKeywords(slug: string): string[] {
  const source = readFileSync(`src/content/projects/${slug}/index.mdx`, 'utf8');
  const block = /^ {2}keywords:\n((?: {4}- .+\n)+)/m.exec(source)?.[1] ?? '';
  return block
    .split('\n')
    .filter(Boolean)
    .map((line) => line.replace(/^ {4}- /, '').replace(/^'(.*)'$/, '$1'));
}

describe('keyword map', () => {
  const all = KEYWORD_MAP.flatMap((page) =>
    [page.primary, ...page.secondary].map((keyword) => ({ keyword: normalize(keyword), page })),
  );

  it('gives every keyword to exactly one page (no cannibalization)', () => {
    const owners = new Map<string, string>();
    for (const { keyword, page } of all) {
      const owner = owners.get(keyword);
      expect(owner, `"${keyword}" is on ${owner} and on ${page.path}`).toBeUndefined();
      owners.set(keyword, page.path);
    }
  });

  it('lists every page once and keeps secondary keywords to five', () => {
    const paths = KEYWORD_MAP.map((page) => page.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const page of KEYWORD_MAP)
      expect(page.secondary.length).toBeLessThanOrEqual(MAX_SECONDARY);
  });

  it('matches the seo.keywords of each case study', () => {
    for (const page of KEYWORD_MAP.filter(
      (entry) => entry.kind === 'case-study' && !entry.reserved,
    )) {
      const slug = page.path.replace('/work/', '');
      expect(projectKeywords(slug).map(normalize).sort()).toEqual(
        [page.primary, ...page.secondary].map(normalize).sort(),
      );
    }
  });
});
