import { describe, expect, it } from 'vitest';

import {
  WORK_BREADCRUMBS,
  WORK_META,
  WORK_PATH,
  listVideos,
  nextProject,
  sortProjects,
  workGraph,
} from '@/layouts/work';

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

  // P2.WORK.06: a video without a project has no case study to describe it.
  it('adds a VideoObject for each video without a project', () => {
    const graph = workGraph([
      {
        client: 'Demo Co',
        file: 'demo-promo.mp4',
        title: 'Promo',
        description: 'A demo promo.',
        poster: { src: '/_astro/demo.webp?w=9' },
        durationSeconds: 80,
        addedAt: '2026-12-29',
      },
    ]);

    expect(graph['@graph'].at(-1)).toMatchObject({
      '@type': 'VideoObject',
      '@id': 'https://lejliczijad.com/work#video-demo-promo',
      name: 'Demo Co: Promo',
      thumbnailUrl: ['https://lejliczijad.com/_astro/demo.webp'],
      uploadDate: '2026-12-29',
      duration: 'PT1M20S',
      contentUrl: 'https://lejliczijad.com/media/demo-promo.mp4',
    });
  });

  // P2.WORK.08: the Videos section.
  it('lists the videos of the projects in listing order, then the ones without a project', () => {
    const video = (file: string, title = file) => ({
      file,
      title,
      poster: { src: '/p.webp', width: 9, height: 16, format: 'webp' as const },
      aspect: 'portrait' as const,
    });
    const listed = listVideos(
      [
        {
          ...project('Old', false, 2024),
          slug: 'old',
          client: { name: 'Old Co' },
          videos: [video('old.mp4')],
        },
        { ...project('None', true, 2026), slug: 'none', client: { name: 'None Co' } },
        {
          ...project('New', true, 2025),
          slug: 'new',
          client: { name: 'New Co' },
          videos: [video('new-b.mp4'), video('new-a.mp4')],
        },
      ],
      [
        { ...video('z.mp4', 'Z'), client: 'Barber' },
        { ...video('b.mp4', 'B'), client: 'Auto' },
        { ...video('a.mp4', 'A'), client: 'Auto' },
      ],
    );
    expect(listed.map(({ file, client, projectSlug }) => [file, client, projectSlug])).toEqual([
      ['new-b.mp4', 'New Co', 'new'],
      ['new-a.mp4', 'New Co', 'new'],
      ['old.mp4', 'Old Co', 'old'],
      ['a.mp4', 'Auto', undefined],
      ['b.mp4', 'Auto', undefined],
      ['z.mp4', 'Barber', undefined],
    ]);
  });

  // P1.WORK.05: the circular "Next project" follows the listing order.
  describe('nextProject', () => {
    const entry = (slug: string, featured: boolean, year: number) => ({
      slug,
      ...project(slug, featured, year),
    });
    const all = [entry('c', false, 2024), entry('a', true, 2026), entry('b', false, 2025)];

    it('follows the listing order and wraps from the last project to the first', () => {
      // Listing order: a (featured), b (2025), c (2024).
      expect(nextProject(all, 'a')?.slug).toBe('b');
      expect(nextProject(all, 'b')?.slug).toBe('c');
      expect(nextProject(all, 'c')?.slug).toBe('a');
    });

    it('does not depend on the order the entries were passed in', () => {
      expect(nextProject([...all].reverse(), 'c')?.slug).toBe('a');
    });

    it('never points at itself: a lone project or an unknown slug has no next', () => {
      expect(nextProject([entry('only', true, 2026)], 'only')).toBeUndefined();
      expect(nextProject(all, 'ghost')).toBeUndefined();
      expect(nextProject([], 'a')).toBeUndefined();
    });

    it('with two projects each one leads to the other', () => {
      const two = [entry('x', true, 2026), entry('y', false, 2025)];
      expect(nextProject(two, 'x')?.slug).toBe('y');
      expect(nextProject(two, 'y')?.slug).toBe('x');
    });
  });
});
