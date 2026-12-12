import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  LAB_INDEX_BREADCRUMBS,
  LAB_INDEX_META,
  assertMeta,
  labBreadcrumbs,
  labEntryGraph,
  labEntryMeta,
  labIndexGraph,
  labPath,
  sortExperiments,
} from '@/layouts/lab';

const ENTRY = readFileSync(
  resolve(import.meta.dirname, '../../../src/content/lab/face-scan-explained.mdx'),
  'utf8',
);
const frontmatter = (key: string): string =>
  new RegExp(`^${key}: (.+)$`, 'm').exec(ENTRY)?.[1]?.trim() ?? '';

// Lab pages (prd.md §7.7; listing and template from P2.PAGES.09).
describe('lab layout rules', () => {
  it('builds the paths and the breadcrumb trail', () => {
    expect(labPath('face-scan-explained')).toBe('/lab/face-scan-explained');
    expect(LAB_INDEX_BREADCRUMBS).toEqual([{ name: 'Lab', path: '/lab' }]);
    expect(labBreadcrumbs('Face scan explained', 'face-scan-explained')).toEqual([
      { name: 'Lab', path: '/lab' },
      { name: 'Face scan explained', path: '/lab/face-scan-explained' },
    ]);
  });

  it('enforces the title and description limits', () => {
    expect(() => assertMeta({ title: 'x'.repeat(61), description: 'y'.repeat(150) }, 't')).toThrow(
      /60/,
    );
    expect(() => assertMeta({ title: 'ok', description: 'short' }, 't')).toThrow(/140–160/);
    expect(LAB_INDEX_META.title.length).toBeLessThanOrEqual(60);
  });

  it('gives the face scan entry valid meta', () => {
    const meta = labEntryMeta({
      slug: frontmatter('slug'),
      title: frontmatter('title'),
      description: frontmatter('description'),
    });
    expect(meta.title).toBe('Face scan explained — Zijad Lejlić');
    expect(meta.description.length).toBeGreaterThanOrEqual(140);
  });

  it('sorts experiments newest first', () => {
    const sorted = sortExperiments([
      { title: 'B', publishedAt: new Date('2026-01-01') },
      { title: 'A', publishedAt: new Date('2026-06-01') },
      { title: 'C', publishedAt: new Date('2026-01-01') },
    ]);
    expect(sorted.map((e) => e.title)).toEqual(['A', 'B', 'C']);
  });

  it('builds valid JSON-LD graphs for the listing and an experiment', () => {
    const index = labIndexGraph();
    expect(index['@graph'].map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'CollectionPage',
    ]);
    const entry = labEntryGraph({
      slug: 'face-scan-explained',
      title: 'Face scan explained',
      description: frontmatter('description'),
      tech: ['Blender'],
      publishedAt: '2026-12-12',
    });
    const work = entry['@graph'].find((node) => node['@type'] === 'CreativeWork');
    expect(work?.image).toBe('https://lejliczijad.com/og/lab/face-scan-explained.png');
    expect(work?.creator).toEqual({ '@id': 'https://lejliczijad.com/#person' });
  });
});
