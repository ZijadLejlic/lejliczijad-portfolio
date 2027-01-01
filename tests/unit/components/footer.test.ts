import { builtLinks } from '@/components/layout/built-links';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import Footer from '@/components/layout/Footer.astro';
import {
  msUntilNextMinute,
  parseLongOffset,
  readClock,
  socialLinks,
  zoneLabel,
} from '@/components/layout/footer';
import { FOOTER_NAV, LEGAL_NAV } from '@/data/nav';
import { site } from '@/data/site';

// Footer (P1.LAY.06): the clock rules, the social list and the rendered markup.
const ZONE = 'Europe/Sarajevo';

describe('parseLongOffset', () => {
  it.each([
    ['GMT', 0],
    ['GMT+01:00', 60],
    ['GMT+02:00', 120],
    ['GMT-03:30', -210],
    ['GMT+5:30', 330],
    ['GMT−08:00', -480],
  ])('%s → %i minutes', (value, minutes) => {
    expect(parseLongOffset(value)).toBe(minutes);
  });

  it('rejects a value it does not understand', () => {
    expect(() => parseLongOffset('CET')).toThrow(/Unrecognized/);
  });
});

describe('zoneLabel', () => {
  it.each([
    [60, 'CET'],
    [120, 'CEST'],
    [0, 'UTC+0'],
    [-300, 'UTC-5'],
    [330, 'UTC+5:30'],
  ])('%i → %s', (offset, label) => {
    expect(zoneLabel(offset)).toBe(label);
  });
});

describe('readClock (Europe/Sarajevo)', () => {
  it('shows CET in winter', () => {
    expect(readClock(new Date('2026-12-15T13:05:00Z'), ZONE)).toEqual({
      time: '14:05',
      zone: 'CET',
    });
  });

  it('shows CEST in summer', () => {
    expect(readClock(new Date('2027-07-15T13:05:00Z'), ZONE)).toEqual({
      time: '15:05',
      zone: 'CEST',
    });
  });

  it('switches to CEST at the spring change (last Sunday of March, 01:00 UTC)', () => {
    expect(readClock(new Date('2027-03-28T00:59:00Z'), ZONE)).toEqual({
      time: '01:59',
      zone: 'CET',
    });
    expect(readClock(new Date('2027-03-28T01:00:00Z'), ZONE)).toEqual({
      time: '03:00',
      zone: 'CEST',
    });
  });

  it('switches back to CET at the autumn change (last Sunday of October, 01:00 UTC)', () => {
    expect(readClock(new Date('2027-10-31T00:59:00Z'), ZONE)).toEqual({
      time: '02:59',
      zone: 'CEST',
    });
    expect(readClock(new Date('2027-10-31T01:00:00Z'), ZONE)).toEqual({
      time: '02:00',
      zone: 'CET',
    });
  });

  it('uses 24-hour time with midnight as 00:00', () => {
    expect(readClock(new Date('2026-12-15T23:00:00Z'), ZONE).time).toBe('00:00');
  });
});

describe('msUntilNextMinute', () => {
  it('counts down to the next full minute', () => {
    expect(msUntilNextMinute(new Date('2026-12-15T10:00:00.000Z'))).toBe(60_000);
    expect(msUntilNextMinute(new Date('2026-12-15T10:00:59.500Z'))).toBe(500);
  });
});

describe('socialLinks', () => {
  it('lists only profiles that exist, in a fixed order', () => {
    expect(
      socialLinks({ github: 'https://github.com/x', linkedin: 'https://linkedin.com/in/x' }),
    ).toEqual([
      { label: 'LinkedIn', href: 'https://linkedin.com/in/x' },
      { label: 'GitHub', href: 'https://github.com/x' },
    ]);
  });

  it('is empty when no profile is set', () => {
    expect(socialLinks({})).toEqual([]);
  });
});

describe('Footer markup', () => {
  let container: AstroContainer;
  let html: string;

  beforeAll(async () => {
    container = await AstroContainer.create();
    html = await container.renderToString(Footer, { props: { path: '/process' } });
  });

  const anchor = (href: string): string =>
    [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`href="${href}"`)) ??
    '';

  it('is a contentinfo footer with the closing call to action', () => {
    expect(html).toContain('<footer');
    expect(html).toContain('Have a project in mind?');
    expect(anchor('/contact')).toBeTruthy();
    expect(anchor(`mailto:${site.email}`)).toBeTruthy();
  });

  // The built page reports its path as /index.html (`build.format: 'file'`).
  it.each(['/', '/index.html'])('leaves the call to action out on Home (%s)', async (path) => {
    const home = await container.renderToString(Footer, { props: { path } });
    expect(home).not.toContain('Have a project in mind?');
    expect(home).not.toContain('cta_book_call_click');
    expect(home).toContain(`aria-label="Footer"`);
  });

  it.each(['/blog/my-article', '/blog/my-article.html'])(
    'leaves the call to action out on an article (%s)',
    async (path) => {
      const article = await container.renderToString(Footer, { props: { path } });
      expect(article).not.toContain('Have a project in mind?');
    },
  );

  it.each(['/blog', '/blog/2', '/blog/tag/web-apps'])(
    'keeps the call to action on the listing (%s)',
    async (path) => {
      const listing = await container.renderToString(Footer, { props: { path } });
      expect(listing).toContain('Have a project in mind?');
    },
  );

  it('links every primary, secondary and legal page', () => {
    for (const item of builtLinks([...FOOTER_NAV, ...LEGAL_NAV])) {
      expect(anchor(item.href), item.href).toBeTruthy();
    }
  });

  it('marks the current page', () => {
    expect(anchor('/process')).toContain('aria-current="page"');
    expect(anchor('/work')).not.toContain('aria-current');
  });

  it('opens social profiles safely in a new tab', () => {
    const github = anchor(site.social.github ?? '');
    expect(github).toContain('target="_blank"');
    expect(github).toContain('noopener');
  });

  it('keeps the clock hidden until the script fills it, and names the zone element', () => {
    expect(html).toMatch(/<p[^>]*data-local-clock[^>]*hidden/);
    expect(html).toContain('data-local-time');
    expect(html).toContain('data-local-zone');
  });

  it('renders the availability badge and the copyright with the site name', () => {
    expect(html).toContain('data-availability="available"');
    expect(html).toContain(site.name);
    expect(html).toMatch(/data-footer-year[^>]*>\d{4}</);
  });
});
