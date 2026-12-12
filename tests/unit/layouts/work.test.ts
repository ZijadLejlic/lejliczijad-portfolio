import { describe, expect, it } from 'vitest';

import { WORK_BREADCRUMBS, WORK_META, WORK_PATH, sortProjects, workGraph } from '@/layouts/work';

const project = (title: string, featured: boolean, year: number, order = 1) => ({
  title,
  featured,
  year,
  order,
});

// Work listing (P1.WORK.01, prd.md §7.2).
describe('work listing rules', () => {
  it('puts featured projects first, then the newest year', () => {
    const sorted = sortProjects([
      project('Old short', false, 2023),
      project('Featured old', true, 2024),
      project('New short', false, 2026),
      project('Featured new', true, 2026),
    ]);
    expect(sorted.map((p) => p.title)).toEqual([
      'Featured new',
      'Featured old',
      'New short',
      'Old short',
    ]);
  });

  it('breaks ties by order, then by title, and leaves the input untouched', () => {
    const input = [
      project('Beta', false, 2025, 2),
      project('Alpha', false, 2025, 2),
      project('Gamma', false, 2025, 1),
    ];
    expect(sortProjects(input).map((p) => p.title)).toEqual(['Gamma', 'Alpha', 'Beta']);
    expect(input.map((p) => p.title)).toEqual(['Beta', 'Alpha', 'Gamma']);
  });

  it('has meta within tech.md §12.1 limits and a Work breadcrumb', () => {
    expect(WORK_PATH).toBe('/work');
    expect(WORK_META.title.length).toBeLessThanOrEqual(60);
    expect(WORK_META.description.length).toBeGreaterThanOrEqual(140);
    expect(WORK_META.description.length).toBeLessThanOrEqual(160);
    expect(WORK_BREADCRUMBS).toEqual([{ name: 'Work', path: '/work' }]);
  });

  it('describes the page as a collection page in one graph', () => {
    const graph = workGraph();
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'CollectionPage',
    ]);
  });
});
