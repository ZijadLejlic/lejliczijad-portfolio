import { builtLinks } from '@/components/layout/built-links';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import Header from '@/components/layout/Header.astro';
import {
  HEADER_HERO_ATTR,
  HEADER_HERO_ATTRIBUTES,
  heroRootMargin,
  navCurrent,
  normalizePath,
} from '@/components/layout/header';
import Hero from '@/components/sections/Hero.astro';
import { HEADER_CTA, PRIMARY_NAV, PRIMARY_NAV_LABEL } from '@/data/nav';
import { availabilityLabel, site } from '@/data/site';

// Header (P1.LAY.03): the current-page rules and the rendered markup.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

// The mobile menu (P1.LAY.05) is a <dialog> at the end of the header and repeats the links and the
// current-page marks; its own markup is tested in mobile-menu.test.ts. Everything here is the bar
// before it.
const render = async (path?: string) =>
  (await container.renderToString(Header, { props: path === undefined ? {} : { path } })).split(
    '<dialog',
  )[0] ?? '';

/** Opening tag of the link to `href`, whatever order its attributes come in. */
const anchor = (html: string, href: string): string =>
  [...html.matchAll(/<a\b[^>]*>/g)]
    .map((m) => m[0])
    .find((tag) => tag.includes(`href="${href}"`)) ?? '';

describe('normalizePath', () => {
  it.each([
    ['/', '/'],
    ['', '/'],
    ['/about', '/about'],
    ['/about/', '/about'],
    ['/about.html', '/about'],
    ['/index.html', '/'],
    ['/work/index.html', '/work'],
    ['/work?type=app', '/work'],
    ['/work#top', '/work'],
  ])('%s → %s', (input, expected) => {
    expect(normalizePath(input)).toBe(expected);
  });
});

describe('navCurrent', () => {
  it('marks the exact page', () => {
    expect(navCurrent('/about', '/about')).toBe('page');
    expect(navCurrent('/about.html', '/about')).toBe('page');
  });

  it('marks a section when the visitor is on a page inside it', () => {
    expect(navCurrent('/work/avicena', '/work')).toBe('true');
  });

  it('does not mark a link whose name only starts the same way', () => {
    expect(navCurrent('/workshop', '/work')).toBeUndefined();
    expect(navCurrent('/services', '/work')).toBeUndefined();
  });

  it('marks the home link only on the home page', () => {
    expect(navCurrent('/', '/')).toBe('page');
    expect(navCurrent('/index.html', '/')).toBe('page');
    expect(navCurrent('/about', '/')).toBeUndefined();
  });
});

describe('Header', () => {
  it('holds the mobile menu toggle and dialog', async () => {
    const html = await container.renderToString(Header, { props: { path: '/' } });
    expect(html).toContain('class="mobile-menu-toggle"');
    expect(html).toContain('<dialog id="mobile-menu"');
  });

  it('is a banner with a named primary navigation holding every link in order', async () => {
    const html = await render('/');
    expect(html).toContain('<header');
    expect(html).toContain(`<nav class="site-header__nav`);
    expect(html).toContain(`aria-label="${PRIMARY_NAV_LABEL}"`);
    const hrefs = [...html.matchAll(/<a[^>]*href="(\/[a-z]*)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual([
      '/',
      ...builtLinks(PRIMARY_NAV).map((item) => item.href),
      HEADER_CTA.href,
      '/bs',
    ]);
  });

  it('names the wordmark link so the visible text is part of the accessible name', async () => {
    const html = await render('/');
    expect(html).toContain(`aria-label="${site.name}, home"`);
    expect(html).toMatch(new RegExp(`>\\s*${site.name}\\s*</a>`));
  });

  it('renders the Book a call CTA as a link to /contact', async () => {
    const html = await render('/');
    const cta = anchor(html, '/contact');
    expect(cta).toContain('class="button button--primary');
    expect(html).toContain('Book a call');
  });

  it('reads the availability badge from site.ts', async () => {
    const html = await render('/');
    expect(html).toContain(availabilityLabel(site.availability));
  });

  it('renders the transparent top state for the scroll script to take over (P1.LAY.04)', async () => {
    const html = await render();
    const tag = html.match(/<header\b[^>]*>/)?.[0] ?? '';
    expect(tag).toContain('data-site-header');
    expect(tag).toContain('data-header-state="top"');
  });

  it('puts aria-current="page" on the current link only', async () => {
    const html = await render('/process');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(anchor(html, '/process')).toContain('aria-current="page"');
    expect(html).not.toContain('aria-current="true"');
  });

  it('marks the home wordmark on the home page and no nav link', async () => {
    const html = await render('/');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(anchor(html, '/')).toContain('aria-current="page"');
  });

  it('marks the section link, not the page, inside a section', async () => {
    const html = await render('/work/avicena');
    expect(anchor(html, '/work')).toContain('aria-current="true"');
    expect(html).not.toContain('aria-current="page"');
  });
});

// No duplicates next to the hero (P1.LAY.12).
describe('hero duplicates', () => {
  it('marks the Home hero, so the header knows to hide its copies', async () => {
    const html = await container.renderToString(Hero);
    expect(html).toMatch(new RegExp(`<section class="hero[^>]*${HEADER_HERO_ATTR}`));
    expect(HEADER_HERO_ATTRIBUTES).toEqual({ [HEADER_HERO_ATTR]: '' });
  });

  it('wraps the badge and the CTA, and nothing else, in hideable echoes', async () => {
    const html = await render();
    const echoes = html.match(/class="site-header__echo [^"]*"/g) ?? [];
    expect(echoes).toEqual([
      expect.stringContaining('site-header__echo--badge'),
      expect.stringContaining('site-header__echo--cta'),
    ]);
    // The header never hides anything itself: the state comes from the page and the script.
    expect(html).not.toContain('data-hero-passed');
  });

  it('leaves the strip under the header out of the observed area', () => {
    expect(heroRootMargin(72)).toBe('-72px 0px 0px 0px');
    expect(heroRootMargin(72.4)).toBe('-72px 0px 0px 0px');
    expect(heroRootMargin(0)).toBe('-0px 0px 0px 0px');
    expect(heroRootMargin(-5)).toBe('-0px 0px 0px 0px');
  });
});
