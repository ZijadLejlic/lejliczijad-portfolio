import { describe, expect, it } from 'vitest';

import {
  ABOUT_ABROAD,
  ABOUT_COPY,
  ABOUT_META,
  ABOUT_STACK,
  ABOUT_STORY,
  ABOUT_TIMELINE,
  ABOUT_VALUES,
  TIMELINE_YEARS,
  aboutGraph,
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

  it('builds a graph with a ProfilePage about the site owner', () => {
    const nodes = aboutGraph()['@graph'];
    expect(nodes.map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'ProfilePage',
    ]);
    expect(nodes[3]?.mainEntity).toEqual({ '@id': nodes[1]?.['@id'] });
  });
});
