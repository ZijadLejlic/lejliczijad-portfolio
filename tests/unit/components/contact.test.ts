import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import CallTypeCard from '@/components/sections/CallTypeCard.astro';
import { CALL_TYPES, CONTACT_BREADCRUMBS, CONTACT_META } from '@/components/sections/contact';
import { site } from '@/data/site';

// Contact page data and the call type card (P1.CONT.01).
describe('contact data', () => {
  it('offers the two Cal.com event types from site.ts', () => {
    expect(CALL_TYPES.map((call) => [call.title, call.href])).toEqual([
      ['Intro call', site.cal.intro],
      ['Project consultation', site.cal.consultation],
    ]);
  });

  it('says only the intro call is free', () => {
    expect(CALL_TYPES[0]?.meta).toMatch(/15 min.*Free/);
    expect(CALL_TYPES[1]?.meta).toBe('45 min');
  });

  it('has unique kebab-case card ids', () => {
    const ids = CALL_TYPES.map((call) => call.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it('keeps title and description within the SEO limits', () => {
    expect(CONTACT_META.title.length).toBeLessThanOrEqual(60);
    expect(CONTACT_META.description.length).toBeGreaterThanOrEqual(140);
    expect(CONTACT_META.description.length).toBeLessThanOrEqual(160);
  });

  it('ends the breadcrumb trail on /contact', () => {
    expect(CONTACT_BREADCRUMBS.at(-1)).toEqual({ name: 'Contact', path: '/contact' });
  });
});

describe('CallTypeCard', () => {
  let html = '';
  const call = CALL_TYPES[0];

  beforeAll(async () => {
    if (!call) throw new Error('No call types.');
    const container = await AstroContainer.create();
    html = await container.renderToString(CallTypeCard, { props: { call } });
  });

  it('labels the card by its heading', () => {
    expect(html).toMatch(/<article[^>]*id="intro-call"[^>]*aria-labelledby="intro-call-title"/);
    expect(html).toMatch(/<h3[^>]*id="intro-call-title"[^>]*>Intro call<\/h3>/);
  });

  it('links to Cal.com in a new tab, safely and announced', () => {
    expect(html).toContain(`href="${site.cal.intro}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toMatch(/rel="[^"]*noopener[^"]*noreferrer/);
    expect(html).toContain(' (opens in a new tab)');
    expect(html).toContain('data-cursor="open"');
  });

  it('loads nothing from Cal.com before a click', () => {
    expect(html).not.toMatch(/<(iframe|script)[^>]*cal\.com/);
  });
});
