import { describe, expect, it } from 'vitest';

import {
  ABOUT_ABROAD,
  ABOUT_COPY,
  ABOUT_META,
  ABOUT_STACK,
  ABOUT_STORY,
  ABOUT_TIMELINE,
  ABOUT_VALUES,
  aboutGraph,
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
