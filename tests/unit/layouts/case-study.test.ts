import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CASE_STUDY_SECTIONS,
  assertCaseStudySections,
  assertShortCaseStudyBody,
  caseStudyBreadcrumbs,
  caseStudyGraph,
  caseStudyPath,
  heroVideoId,
  isPublished,
  serviceLabels,
  summaryTimeline,
} from '@/layouts/case-study';

// Full case study template rules (P1.WORK.03).
const h2 = (text: string) => ({ depth: 2, text });
const FILE = 'projects/demo/index.mdx';
const ALL = CASE_STUDY_SECTIONS.map((s) => h2(s.heading));
const REQUIRED = CASE_STUDY_SECTIONS.filter((s) => s.required).map((s) => h2(s.heading));

describe('assertCaseStudySections', () => {
  it('accepts every section in order, and only the required ones', () => {
    expect(() => assertCaseStudySections(ALL, FILE)).not.toThrow();
    expect(() => assertCaseStudySections(REQUIRED, FILE)).not.toThrow();
  });

  it('ignores ### and deeper headings', () => {
    const withSub = [...ALL.slice(0, 2), { depth: 3, text: 'Anything' }, ...ALL.slice(2)];
    expect(() => assertCaseStudySections(withSub, FILE)).not.toThrow();
  });

  it('fails on a missing required section and names the file', () => {
    const missing = REQUIRED.filter((h) => h.text !== 'Architecture');
    expect(() => assertCaseStudySections(missing, FILE)).toThrow(
      /projects\/demo\/index\.mdx: missing section "## Architecture"/,
    );
  });

  it('fails on an unknown, duplicated or out-of-order section', () => {
    expect(() => assertCaseStudySections([...REQUIRED, h2('Features')], FILE)).toThrow(
      /unknown section "## Features"/,
    );
    expect(() => assertCaseStudySections([...REQUIRED, h2('Results')], FILE)).toThrow(
      /out of order/,
    );
    const swapped = [REQUIRED[1], REQUIRED[0], ...REQUIRED.slice(2)].filter((h) => h !== undefined);
    expect(() => assertCaseStudySections(swapped, FILE)).toThrow(/out of order/);
  });
});

describe('sections that open on click (P5.UP.11)', () => {
  const PROJECTS = 'src/content/projects';
  const full = readdirSync(PROJECTS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name: slug }) => ({
      slug,
      mdx: readFileSync(join(PROJECTS, slug, 'index.mdx'), 'utf8'),
    }))
    .filter(({ mdx }) => /^format: full$/m.test(mdx));

  it('finds the full case studies', () => {
    expect(full.length).toBeGreaterThan(0);
  });

  it.each(full)('$slug keeps Architecture and Process in Details', ({ mdx }) => {
    const collapsed = [
      ...mdx.matchAll(
        /<Details(?: preview="[^"]+")?>\s*<Fragment slot="heading">\s*## (.+?)\s*<\/Fragment>/g,
      ),
    ].map((match) => match[1]);
    expect(collapsed).toEqual(['Architecture', 'Process']);
  });

  it.each(full)('$slug provides an architecture preview in both languages', ({ slug, mdx }) => {
    const bs = readFileSync(join(PROJECTS, slug, 'bs.mdx'), 'utf8');
    expect(mdx).toMatch(/<Details preview="[^"]+">\s*<Fragment slot="heading">\s*## Architecture/);
    expect(bs).toMatch(/<Details preview="[^"]+">\s*<Fragment slot="heading">\s*## Arhitektura/);
  });
});

describe('helpers', () => {
  it('maps service slugs to visitor labels', () => {
    expect(serviceLabels(['web-app-development', 'seo', 'ai-integration'])).toEqual([
      'Web app development',
      'SEO',
      'AI integration',
    ]);
  });

  it('builds the path and the Work › Project trail', () => {
    expect(caseStudyPath('avicena')).toBe('/work/avicena');
    expect(caseStudyBreadcrumbs('Avicena', 'avicena')).toEqual([
      { name: 'Work', path: '/work' },
      { name: 'Avicena', path: '/work/avicena' },
    ]);
  });

  it('uses the duration as timeline, or the year without one', () => {
    expect(summaryTimeline('4 months', 2025)).toBe('4 months');
    expect(summaryTimeline(undefined, 2025)).toBe('2025');
  });

  it('keeps drafts out of production only', () => {
    expect(isPublished({ draft: true }, true)).toBe(false);
    expect(isPublished({ draft: false }, true)).toBe(true);
    expect(isPublished({ draft: true }, false)).toBe(true);
  });
});

describe('short case study rules (P1.WORK.04)', () => {
  it('accepts a body without ## sections, with or without deeper headings', () => {
    expect(() => assertShortCaseStudyBody([], FILE)).not.toThrow();
    expect(() => assertShortCaseStudyBody([{ depth: 3, text: 'Detail' }], FILE)).not.toThrow();
  });

  it('fails on a ## section and names the file and the heading', () => {
    expect(() => assertShortCaseStudyBody([h2('The challenge')], FILE)).toThrow(
      /projects\/demo\/index\.mdx: a short case study has no "##" sections, found "## The challenge"/,
    );
  });

  it('leads with the video only for video projects', () => {
    expect(heroVideoId({ type: 'video', youtubeId: 'aqz-KE-bpKQ' })).toBe('aqz-KE-bpKQ');
    expect(heroVideoId({ type: 'website', youtubeId: 'aqz-KE-bpKQ' })).toBeUndefined();
    expect(heroVideoId({ type: 'app' })).toBeUndefined();
  });
});

describe('caseStudyGraph (P1.WORK.06)', () => {
  const base = {
    slug: 'demo-clinic',
    title: 'Demo Clinic',
    summary: 'Demo summary.',
    type: 'app' as const,
    coverSrc: '/_astro/cover.abc123.png?origWidth=1600',
    keywords: ['demo', 'clinic'],
    publishedAt: new Date('2026-12-01'),
  };
  const nodes = (g: ReturnType<typeof caseStudyGraph>) => g['@graph'];
  const byType = (g: ReturnType<typeof caseStudyGraph>, type: string) =>
    nodes(g).find((n) => n['@type'] === type);

  it('builds site-wide nodes, breadcrumb, page and project in one graph', () => {
    const g = caseStudyGraph(base);
    expect(nodes(g).map((n) => n['@type'])).toEqual([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'WebPage',
      'SoftwareApplication',
    ]);
    expect(byType(g, 'WebPage')).toMatchObject({
      '@id': 'https://lejliczijad.com/work/demo-clinic#webpage',
      mainEntity: { '@id': 'https://lejliczijad.com/work/demo-clinic#project' },
      breadcrumb: { '@id': 'https://lejliczijad.com/work/demo-clinic#breadcrumb' },
    });
  });

  it('uses the short breadcrumb name without changing the project or page title', () => {
    const graph = caseStudyGraph({
      ...base,
      title: 'Demo Clinic: a management system',
      breadcrumbTitle: 'Demo Clinic',
    });
    expect(byType(graph, 'BreadcrumbList')).toMatchObject({
      itemListElement: expect.arrayContaining([expect.objectContaining({ name: 'Demo Clinic' })]),
    });
    expect(byType(graph, 'WebPage')).toMatchObject({ name: 'Demo Clinic: a management system' });
  });

  it('uses SoftwareApplication for apps and CreativeWork for sites and videos', () => {
    expect(byType(caseStudyGraph(base), 'SoftwareApplication')).toBeDefined();
    expect(byType(caseStudyGraph({ ...base, type: 'website' }), 'CreativeWork')).toBeDefined();
    expect(byType(caseStudyGraph({ ...base, type: 'video' }), 'CreativeWork')).toBeDefined();
  });

  it('strips the dev query from the cover and keeps the live URL', () => {
    const g = caseStudyGraph({ ...base, liveUrl: 'https://www.example.com' });
    expect(byType(g, 'SoftwareApplication')).toMatchObject({
      image: 'https://lejliczijad.com/_astro/cover.abc123.png',
      url: 'https://www.example.com/',
      keywords: 'demo, clinic',
    });
  });

  it('adds a VideoObject only when the project has a YouTube id', () => {
    expect(byType(caseStudyGraph(base), 'VideoObject')).toBeUndefined();
    const walkthrough = byType(
      caseStudyGraph({ ...base, youtubeId: 'dQw4w9WgXcQ' }),
      'VideoObject',
    );
    expect(walkthrough).toMatchObject({
      name: 'Demo Clinic: video walkthrough',
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    });
    expect(walkthrough).not.toHaveProperty('duration');
    const video = byType(
      caseStudyGraph({ ...base, type: 'video', youtubeId: 'dQw4w9WgXcQ' }),
      'VideoObject',
    );
    expect(video).toMatchObject({ name: 'Demo Clinic' });
  });

  it('adds one VideoObject per video hosted here, with its own date and duration', () => {
    const video = {
      file: 'demo-promo.mp4',
      title: 'Promo',
      description: 'A demo promo.',
      posterSrc: '/_astro/poster.abc.webp?origWidth=720',
      durationSeconds: 53,
      addedAt: new Date('2026-12-29'),
    };
    const g = caseStudyGraph({
      ...base,
      videos: [video, { ...video, file: 'demo-second.mp4', title: 'Second' }],
    });
    const videos = nodes(g).filter((n) => n['@type'] === 'VideoObject');
    expect(videos).toHaveLength(2);
    expect(videos[0]).toMatchObject({
      name: 'Demo Clinic: Promo',
      contentUrl: 'https://lejliczijad.com/media/demo-promo.mp4',
      thumbnailUrl: ['https://lejliczijad.com/_astro/poster.abc.webp'],
      uploadDate: '2026-12-29T00:00:00.000Z',
      duration: 'PT53S',
    });
  });

  it('adds a Review of the project, verbatim, only with a testimonial', () => {
    expect(byType(caseStudyGraph(base), 'Review')).toBeUndefined();
    const g = caseStudyGraph(base, {
      quote: 'Exactly as said.',
      author: 'Demo Author',
      role: 'Owner',
      rating: 5,
      date: new Date('2026-11-01'),
    });
    expect(byType(g, 'Review')).toMatchObject({
      itemReviewed: { '@id': 'https://lejliczijad.com/work/demo-clinic#project' },
      reviewBody: 'Exactly as said.',
      reviewRating: { ratingValue: 5 },
      datePublished: '2026-11-01T00:00:00.000Z',
    });
  });

  it('serializes dates and rejects an invalid YouTube id', () => {
    const g = caseStudyGraph({ ...base, updatedAt: new Date('2026-12-05') });
    expect(byType(g, 'WebPage')).toMatchObject({ dateModified: '2026-12-05T00:00:00.000Z' });
    expect(() => caseStudyGraph({ ...base, youtubeId: 'bad' })).toThrow(/not a valid YouTube id/);
  });
});
