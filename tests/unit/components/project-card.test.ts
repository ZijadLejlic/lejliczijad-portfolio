import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import { CARD_GRID_SIZES } from '@/components/media/picture';
import ProjectCard from '@/components/ui/ProjectCard.astro';
import {
  PROJECT_CARD_MAX_TAGS,
  assertInternalHref,
  assertPreviewVideo,
  mediaCursor,
  previewAllowed,
  projectCardClasses,
  projectTypeLabel,
  visibleStack,
} from '@/components/ui/project-card';

import css from '@/styles/project-card.css?raw';
import thumb from '../../fixtures/case-study/images/screen-dashboard.png';

// Helpers and server-rendered markup of ProjectCard (P1.DS.14). Hover, focus and the preview
// video run in real browsers in tests/e2e/project-card.spec.ts.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const BASE = {
  href: '/work/demo',
  title: 'Demo project',
  description: 'Patient records and appointments',
  type: 'app' as const,
  stack: ['Astro', 'Svelte', 'PostgreSQL', 'Cloudflare'],
  image: thumb,
  imageAlt: 'Demo thumbnail',
  headingLevel: 3 as const,
};

describe('helpers', () => {
  it('labels project types', () => {
    expect(projectTypeLabel('app')).toBe('Web app');
    expect(projectTypeLabel('website')).toBe('Website');
    expect(projectTypeLabel('video')).toBe('Video');
  });

  it('builds the size classes', () => {
    expect(projectCardClasses('large')).toEqual(['project-card', 'project-card--large']);
    expect(projectCardClasses('small')).toEqual(['project-card', 'project-card--small']);
  });

  it('shows only the first few stack items', () => {
    expect(visibleStack(['a', 'b', 'c', 'd', 'e'])).toHaveLength(PROJECT_CARD_MAX_TAGS);
    expect(visibleStack(['a'])).toEqual(['a']);
  });

  it('gives only video projects a Play cursor on the media', () => {
    expect(mediaCursor('video')).toBe('play');
    expect(mediaCursor('app')).toBeUndefined();
    expect(mediaCursor('website')).toBeUndefined();
  });

  it('accepts only root-relative card links', () => {
    expect(assertInternalHref('/work/a')).toBe('/work/a');
    expect(() => assertInternalHref('https://example.com')).toThrow(/root-relative/);
    expect(() => assertInternalHref('//example.com')).toThrow(/root-relative/);
    expect(() => assertInternalHref('mailto:a@b.c')).toThrow(/root-relative/);
  });

  it('accepts only same-origin mp4 or webm previews', () => {
    expect(assertPreviewVideo('/video/a.mp4')).toBe('/video/a.mp4');
    expect(assertPreviewVideo('/video/a.webm?v=1')).toBe('/video/a.webm?v=1');
    expect(() => assertPreviewVideo('https://cdn.example.com/a.mp4')).toThrow(/hoverVideo/);
    expect(() => assertPreviewVideo('/video/a.gif')).toThrow(/hoverVideo/);
  });

  it('allows a preview only with a hovering fine pointer and no reduced motion', () => {
    const env = (hover: boolean, reduced: boolean) => ({
      matchMedia: (query: string) => ({
        matches: query.includes('hover: hover') ? hover : reduced,
      }),
    });
    expect(previewAllowed(env(true, false))).toBe(true);
    expect(previewAllowed(env(false, false))).toBe(false);
    expect(previewAllowed(env(true, true))).toBe(false);
  });
});

describe('ProjectCard markup', () => {
  it('renders one link named by the title and the heading at the given level', async () => {
    const html = await container.renderToString(ProjectCard, { props: { ...BASE } });
    expect(html).toMatch(/<h3 [^>]*class="[^"]*project-card__title/);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toMatch(/<a [^>]*href="\/work\/demo"[^>]*>Demo project<\/a>/);
  });

  it('shows the business purpose instead of the project type and year', async () => {
    const html = await container.renderToString(ProjectCard, { props: { ...BASE } });
    expect(html).toContain('Patient records and appointments');
    expect(html).not.toContain('Web app');
    expect(html).not.toContain('2026');
  });

  it('keeps the thumbnail outside the link and describes it', async () => {
    const html = await container.renderToString(ProjectCard, { props: { ...BASE } });
    expect(html).toContain('alt="Demo thumbnail"');
    expect(html.indexOf('<img')).toBeLessThan(html.indexOf('<a '));
  });

  it('marks the card as View and a video poster as Play', async () => {
    const app = await container.renderToString(ProjectCard, { props: { ...BASE } });
    expect(app).toMatch(/<article [^>]*data-cursor="view"/);
    expect(app).not.toContain('data-cursor="play"');

    const video = await container.renderToString(ProjectCard, {
      props: { ...BASE, type: 'video' },
    });
    expect(video).toContain('data-cursor="play"');
    expect(video).toContain('project-card__play');
  });

  it('shows three stack tags, the case study mark and the outcome on large cards', async () => {
    const html = await container.renderToString(ProjectCard, {
      props: { ...BASE, format: 'full', outcome: 'Shorter queues.' },
    });
    expect(html).toContain('Full case study');
    expect(html).toContain('Shorter queues.');
    expect(html).toContain('Astro');
    expect(html).toContain('PostgreSQL');
    expect(html).not.toContain('Cloudflare');
  });

  it('hides the outcome and the case study mark on small short cards', async () => {
    const html = await container.renderToString(ProjectCard, {
      props: { ...BASE, size: 'small', outcome: 'Shorter queues.' },
    });
    expect(html).not.toContain('Shorter queues.');
    expect(html).not.toContain('Full case study');
    expect(html).toContain('project-card--small');
  });

  it('ships the preview video without a src and with the path in data-src', async () => {
    const html = await container.renderToString(ProjectCard, {
      props: { ...BASE, hoverVideo: '/video/demo.mp4' },
    });
    const video = /<video[^>]*>/.exec(html)?.[0] ?? '';
    expect(video).toContain('data-src="/video/demo.mp4"');
    expect(video).not.toMatch(/\ssrc=/);
    expect(video).toContain('preload="none"');
    expect(video).toContain('muted');
    expect(video).toContain('aria-hidden="true"');
  });

  it('renders no video element without hoverVideo', async () => {
    const html = await container.renderToString(ProjectCard, { props: { ...BASE } });
    expect(html).not.toContain('<video');
  });

  it('fails the build on an external href or a bad preview path', async () => {
    await expect(
      container.renderToString(ProjectCard, { props: { ...BASE, href: 'https://example.com' } }),
    ).rejects.toThrow();
    await expect(
      container.renderToString(ProjectCard, { props: { ...BASE, hoverVideo: '/a.gif' } }),
    ).rejects.toThrow();
  });
});

describe('ProjectCard image loading', () => {
  it('is lazy with the card grid sizes by default', async () => {
    const html = await container.renderToString(ProjectCard, {
      props: { ...BASE, size: 'small' },
    });
    expect(html).toContain('loading="lazy"');
    expect(html).toContain(`sizes="${CARD_GRID_SIZES}"`);
  });

  it('loads the priority card eagerly at high priority', async () => {
    const html = await container.renderToString(ProjectCard, {
      props: { ...BASE, priority: true },
    });
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchpriority="high"');
  });
});

describe('project-card.css', () => {
  it('starts every rule with .project-card', () => {
    const selectors = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|})\s*([^{}@]+)\{/g)]
      .flatMap((match) => (match[1] ?? '').split(','))
      .map((selector) => selector.trim())
      .filter(Boolean);
    expect(selectors.length).toBeGreaterThan(5);
    for (const selector of selectors) expect(selector).toMatch(/^\.project-card/);
  });

  it('keeps hover effects inside (hover: hover)', () => {
    const outside = css.replace(/@media \(hover: hover\) \{[\s\S]*?\n\}\n/g, '');
    expect(outside).not.toMatch(/:hover/);
  });

  it('animates only transform and opacity', () => {
    const transitions = [...css.matchAll(/transition:\s*([a-z-]+)/g)].map((match) => match[1]);
    expect(transitions.length).toBeGreaterThan(0);
    for (const property of transitions) expect(['transform', 'opacity']).toContain(property);
  });
});
