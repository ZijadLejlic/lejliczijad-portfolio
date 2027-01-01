import { builtLinks } from '@/components/layout/built-links';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import { navCurrent } from '@/components/layout/header';
import MobileMenu from '@/components/layout/MobileMenu.astro';
import {
  closesMenu,
  MOBILE_MENU_CLOSE_LABEL,
  MOBILE_MENU_ID,
  MOBILE_MENU_LABEL,
  MOBILE_MENU_OPEN_LABEL,
} from '@/components/layout/mobile-menu';
import { HEADER_CTA, MOBILE_NAV_LABEL, PRIMARY_NAV } from '@/data/nav';
import { site } from '@/data/site';

// Mobile menu (P1.LAY.05): the pure click rule and the rendered markup.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (path = '/') => container.renderToString(MobileMenu, { props: { path } });

const click = (overrides: Partial<Parameters<typeof closesMenu>[0]> = {}) => ({
  button: 0,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
  ...overrides,
});

describe('closesMenu', () => {
  it('closes on a plain left click', () => {
    expect(closesMenu(click())).toBe(true);
  });

  it.each([
    ['ctrl', { ctrlKey: true }],
    ['cmd', { metaKey: true }],
    ['shift', { shiftKey: true }],
    ['alt', { altKey: true }],
  ])('stays open when %s opens the link elsewhere', (_name, modifier) => {
    expect(closesMenu(click(modifier))).toBe(false);
  });

  it('stays open on a middle click or when the click was already handled', () => {
    expect(closesMenu(click({ button: 1 }))).toBe(false);
    expect(closesMenu(click({ defaultPrevented: true }))).toBe(false);
  });
});

describe('MobileMenu', () => {
  it('renders a toggle that names the dialog it opens and starts collapsed', async () => {
    const html = await render();
    const toggle = html.match(/<button[^>]*class="mobile-menu-toggle"[^>]*>/)?.[0] ?? '';
    expect(toggle).toContain(`aria-label="${MOBILE_MENU_OPEN_LABEL}"`);
    expect(toggle).toContain('aria-expanded="false"');
    expect(toggle).toContain('aria-haspopup="dialog"');
    expect(toggle).toContain(`aria-controls="${MOBILE_MENU_ID}"`);
    expect(toggle).toContain(`data-modal-open="${MOBILE_MENU_ID}"`);
  });

  it('renders a named dialog with a close button and the primary links in order', async () => {
    const html = await render();
    expect(html).toContain(`<dialog id="${MOBILE_MENU_ID}"`);
    expect(html).toContain(`aria-label="${MOBILE_MENU_LABEL}"`);
    expect(html).toContain(`aria-label="${MOBILE_MENU_CLOSE_LABEL}"`);
    expect(html).toContain(`<nav aria-label="${MOBILE_NAV_LABEL}"`);
    const hrefs = [...html.matchAll(/<a[^>]*href="(\/[a-z]*)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual([
      '/',
      ...builtLinks(PRIMARY_NAV).map((item) => item.href),
      HEADER_CTA.href,
      '/bs',
    ]);
    expect(html).toContain(`${site.name}, home`);
  });

  it('marks the current page like the header does', async () => {
    const html = await render('/process');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(navCurrent('/process', '/process')).toBe('page');
    expect(html).toMatch(
      /<a[^>]*href="\/process"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/process"/,
    );
  });
});
