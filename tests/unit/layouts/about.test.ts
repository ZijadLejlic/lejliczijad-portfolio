import { describe, expect, it } from 'vitest';

import {
  ABOUT_ABROAD,
  ABOUT_COPY,
  ABOUT_META,
  ABOUT_STACK,
  ABOUT_STORY,
  ABOUT_TEASER,
  ABOUT_TIMELINE,
  ABOUT_VALUES,
  TIMELINE_YEARS,
  aboutGraph,
  careerLink,
  splitTitle,
} from '@/layouts/about';

// /about (P1.ABOUT.02): what must never reach the page, and the page graph.
describe('about page data', () => {
  const copy = JSON.stringify([
    ABOUT_META,
    ABOUT_COPY,
    ABOUT_STORY,
    ABOUT_VALUES,
    ABOUT_STACK,
    ABOUT_TIMELINE,
    ABOUT_ABROAD,
  ]);

  it('publishes no phone number, email address or excluded skill', () => {
    expect(copy).not.toMatch(/@|\+\d|\d{6,}/);
    expect(copy).not.toMatch(/python|ankora/i);
  });

  it('grounds the story in the approved clinic and business systems', () => {
    const story = ABOUT_STORY.join(' ');
    for (const detail of [
      'Avicena',
      'patient records',
      'lab orders',
      'Karamujić Petrol',
      'Limont',
      'KP Bau',
    ]) {
      expect(story).toContain(detail);
    }
  });

  it('uses the experience section until a real resume route exists', () => {
    expect(careerLink([])).toEqual({ href: '/about#timeline-title', label: 'View experience' });
    expect(careerLink(['/src/pages/resume.astro'])).toEqual({
      href: '/resume',
      label: 'View resume',
    });
    expect(careerLink(['/src/pages/resume/index.astro']).href).toBe('/resume');
  });

  it('uses confirmed work from the About story in the Home teaser', () => {
    // The job at the clinic is explained on /about; here it reads as if he were not for hire.
    expect(ABOUT_TEASER.lead).not.toMatch(/Avicena|administrator/);
    expect(ABOUT_STORY.join(' ')).toContain('Avicena');
    expect(ABOUT_TEASER.lead).toContain('patient records');
    expect(ABOUT_TEASER.lead).not.toMatch(/\d|python|ankora/i);
  });

  it('makes the solo role explicit and links skill groups to distinct projects', () => {
    expect(ABOUT_STORY.join(' ')).toContain('solo full-stack developer');
    const links = ABOUT_STACK.map((group) => group.example.href);
    expect(new Set(links).size).toBe(ABOUT_STACK.length);
    for (const link of links) expect(link).toMatch(/^\/work\/[a-z-]+$/);
  });

  it('lists every technology once', () => {
    const items = ABOUT_STACK.flatMap((group) => group.items);
    expect(new Set(items).size).toBe(items.length);
  });

  it('splits the accent off the title and rejects one that is not its ending', () => {
    expect(splitTitle(ABOUT_COPY.title, ABOUT_COPY.titleAccent).join('')).toBe(ABOUT_COPY.title);
    expect(() => splitTitle('One title', 'another')).toThrow('must end with');
  });

  it('puts every timeline entry on the drawn years, in line with its label', () => {
    for (const { when, from, to } of ABOUT_TIMELINE) {
      expect(TIMELINE_YEARS).toContain(from);
      if (to !== undefined) expect(TIMELINE_YEARS).toContain(to);
      expect(when).toBe(from === to ? `${from}` : `${from} – ${to ?? 'present'}`);
    }
  });

  it('leads with freelance work, next to the clinic job the Avicena case study mentions', () => {
    expect(ABOUT_TIMELINE[0]).toEqual({
      when: '2024 – present',
      what: 'Freelance Full-Stack Developer',
      detail: 'Websites and business systems, working directly with clients.',
      from: 2024,
    });
    expect(ABOUT_TIMELINE[1]?.what).toContain('IT Administrator, Avicena');
    expect(ABOUT_TIMELINE[1]?.from).toBe(2020);
  });

  it('builds a graph with a ProfilePage about the site owner', () => {
    const nodes = aboutGraph()['@graph'];
    expect(nodes.map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'ProfilePage',
    ]);
    expect(nodes[3]?.mainEntity).toEqual({ '@id': nodes[1]?.['@id'] });
    // P1.ABOUT.07
    expect(nodes[1]).toMatchObject({
      jobTitle: expect.any(String),
      sameAs: expect.arrayContaining([expect.stringContaining('linkedin.com')]),
      knowsAbout: expect.arrayContaining(['Web application development']),
    });
  });
});
