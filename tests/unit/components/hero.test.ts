import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import Hero from '@/components/sections/Hero.astro';
import { HERO_COPY, HOME_META } from '@/components/sections/hero';
import { SELECTED_WORK_ID } from '@/components/sections/selected-work';
import { HEADER_CTA } from '@/data/nav';
import { FACE_ANCHOR_ATTRIBUTE } from '@/fx/face/hero-anchor';

// Home hero (P1.HOME.02): approved copy, CTAs, the face anchor and the hidden clock.
let html = '';

beforeAll(async () => {
  const container = await AstroContainer.create();
  html = await container.renderToString(Hero);
});

describe('Hero', () => {
  it('renders the approved H1 and lead as server text', () => {
    expect(html).toMatch(
      /<h1[^>]*id="hero-title"[^>]*>Custom software for businesses that outgrew spreadsheets\.<\/h1>/,
    );
    expect(html).toContain(HERO_COPY.lead);
    expect(html).toMatch(/<section[^>]*aria-labelledby="hero-title"/);
  });

  it('puts View work, which jumps to the projects, before Book a call', () => {
    const viewWork = html.indexOf(`href="#${SELECTED_WORK_ID}"`);
    expect(viewWork).toBeGreaterThan(-1);
    expect(html.indexOf(`href="${HEADER_CTA.href}"`)).toBeGreaterThan(viewWork);
    expect(html).toContain('View work');
  });

  it('has a decorative, empty face anchor for the FX canvas', () => {
    const anchor = new RegExp(`<div[^>]*${FACE_ANCHOR_ATTRIBUTE}[^>]*></div>`);
    expect(html).toMatch(anchor);
    expect(html).toMatch(new RegExp(`<div[^>]*aria-hidden="true"[^>]*${FACE_ANCHOR_ATTRIBUTE}`));
  });

  it('renders the local clock hidden, so no build-time time shows without JS', () => {
    expect(html).toMatch(/<p[^>]*data-local-clock[^>]*hidden/);
  });

  it('shows the availability badge', () => {
    expect(html).toContain('Available for new projects');
  });
});

describe('HOME_META', () => {
  it('keeps the title within 60 and the description within 140–160 characters', () => {
    expect(HOME_META.title.length).toBeLessThanOrEqual(60);
    expect(HOME_META.description.length).toBeGreaterThanOrEqual(140);
    expect(HOME_META.description.length).toBeLessThanOrEqual(160);
  });
});
