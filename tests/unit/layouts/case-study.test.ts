import { describe, expect, it } from 'vitest';

import {
  CASE_STUDY_SECTIONS,
  assertCaseStudySections,
  assertShortCaseStudyBody,
  caseStudyBreadcrumbs,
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
