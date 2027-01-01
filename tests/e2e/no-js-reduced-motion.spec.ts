import { expect, test as base, type Page } from '@playwright/test';

import { HEADER_CTA, PRIMARY_NAV, PRIMARY_NAV_LABEL } from '../../src/data/nav';
import { site } from '../../src/data/site';

// P1.QA.09: all content stays reachable without JavaScript and with `prefers-reduced-motion`
// (prd.md NFR, tech.md §6.5). Two modes, every indexable page:
//   - no JavaScript: nothing that needs a script to appear may be missing (reveals, FX, menu);
//   - reduced motion with JavaScript: reveals, FX and smooth scroll stand down, content is simply
//     there. `?fx=off` is deliberately NOT used here: reduced motion alone must be enough.
//
// Add every new indexable page here (same list as tests/a11y/axe.spec.ts). `/_dev/*` is not covered.
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'about', path: '/about' },
  { name: 'contact', path: '/contact' },
  { name: 'work', path: '/work' },
  { name: 'guide', path: '/guide/web-app-cost' },
  { name: 'home in Bosnian', path: '/bs' },
  { name: 'contact in Bosnian', path: '/bs/contact' },
  { name: 'lab', path: '/lab' },
  { name: 'lab experiment', path: '/lab/face-scan-explained' },
  { name: 'privacy', path: '/privacy' },
  { name: 'terms', path: '/terms' },
  { name: 'impressum', path: '/impressum' },
  { name: '404', path: '/this-page-does-not-exist' },
] as const;

const PHONE = { width: 375, height: 812 } as const;
const DESKTOP = { width: 1280, height: 800 } as const;
// DS.06: under reduced motion nothing may animate longer than this, except an opacity fade.
const MAX_MOTION_MS = 10;
const TOLERANCE_PX = 1;

interface PageReport {
  h1Count: number;
  mainTextLength: number;
  // Headings and reveal targets a visitor cannot see (transparent or `visibility: hidden`).
  unseen: string[];
  pendingReveals: number;
  overflow: number;
  // Running animations longer than MAX_MOTION_MS that move something other than opacity.
  motion: string[];
}

// Runs in the page. Walks up the tree so a faded parent hides its children too; subtrees that are
// hidden on purpose (`hidden`, `aria-hidden`, `inert`, `<template>`, closed dialogs) are skipped.
function inspect(maxMotionMs: number): PageReport {
  const describe = (el: Element): string => {
    const id = el.id ? `#${el.id}` : '';
    const classes = [...el.classList]
      .slice(0, 2)
      .map((name) => `.${name}`)
      .join('');
    return `${el.tagName.toLowerCase()}${id}${classes}`;
  };
  const hiddenOnPurpose = (el: Element): boolean =>
    el.closest('[hidden], [aria-hidden="true"], [inert], template, dialog:not([open])') !== null;

  const targets = [
    ...document.querySelectorAll('main h1, main h2, main h3, main [data-reveal]'),
  ].filter((el) => !hiddenOnPurpose(el));

  const unseen = targets.filter((el) => {
    for (let node: Element | null = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility === 'hidden' || Number(style.opacity) < 0.99) return true;
    }
    return false;
  });

  const root = document.documentElement;
  const motion = document
    .getAnimations()
    .filter((animation) => {
      const effect = animation as Animation & { effect: KeyframeEffect | null };
      const timing = effect.effect?.getComputedTiming();
      if (!timing || typeof timing.duration !== 'number') return false;
      const total =
        timing.iterations === Infinity ? Infinity : timing.duration * (timing.iterations ?? 1);
      if (total <= maxMotionMs) return false;
      const props = (effect.effect?.getKeyframes() ?? []).flatMap((frame) =>
        Object.keys(frame).filter(
          (key) => !['offset', 'easing', 'composite', 'computedOffset'].includes(key),
        ),
      );
      return props.some((prop) => prop !== 'opacity');
    })
    .map((animation) => {
      const target = (animation as Animation & { effect: KeyframeEffect | null }).effect?.target;
      return target ? describe(target) : 'unknown';
    });

  return {
    h1Count: document.querySelectorAll('h1').length,
    mainTextLength: (document.querySelector('main')?.textContent ?? '').trim().length,
    unseen: unseen.map(describe),
    pendingReveals: document.querySelectorAll('[data-reveal-state="pending"]').length,
    overflow: root.scrollWidth - root.clientWidth,
    motion,
  };
}

async function report(page: Page): Promise<PageReport> {
  await page.waitForLoadState('load');
  return page.evaluate(inspect, MAX_MOTION_MS);
}

async function expectContentAvailable(page: Page, motionAllowed: boolean): Promise<void> {
  const result = await report(page);
  expect(result.h1Count, 'exactly one h1').toBe(1);
  expect(result.mainTextLength, 'main has text').toBeGreaterThan(40);
  expect(result.unseen, 'headings and reveal targets are visible').toEqual([]);
  expect(result.pendingReveals, 'no reveal is waiting for a scroll').toBe(0);
  expect(result.overflow, 'no horizontal scroll').toBeLessThanOrEqual(TOLERANCE_PX);
  if (!motionAllowed) expect(result.motion, 'no motion beyond an opacity fade').toEqual([]);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
}

base.describe('without JavaScript', () => {
  base.use({ javaScriptEnabled: false });

  for (const { name, path } of PAGES) {
    base(`${name}: all content is there`, async ({ page }) => {
      await page.goto(path);
      const html = await page.content();
      expect(html).not.toContain('data-reveal-state');
      await expectContentAvailable(page, true);
    });
  }

  base('primary navigation and the call link are reachable on a phone', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: PRIMARY_NAV_LABEL });
    for (const { label, href } of PRIMARY_NAV) {
      await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute(
        'href',
        href,
      );
      await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('link', { name: HEADER_CTA.label }).first()).toBeVisible();
  });

  base('contact page falls back to the email address', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.locator('form[data-contact-form]')).toBeHidden();
    await expect(page.locator('.contact-form__noscript a')).toHaveAttribute(
      'href',
      `mailto:${site.email}`,
    );
  });
});

base.describe('with reduced motion', () => {
  base.use({ reducedMotion: 'reduce' });

  for (const viewport of [PHONE, DESKTOP]) {
    for (const { name, path } of PAGES) {
      base(`${name} at ${viewport.width} px: all content is there`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(path);
        await expectContentAvailable(page, false);
      });
    }
  }

  base('home does not start the FX canvas', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    const state = await page.evaluate(() => ({
      scroll: getComputedStyle(document.documentElement).scrollBehavior,
      smooth: document.documentElement.classList.contains('lenis-smooth'),
    }));
    expect(state.scroll).not.toBe('smooth');
    expect(state.smooth).toBe(false);
  });
});

// The reset in motion.css times every transition at 0.01ms. Without a transition of its own an
// element would get the default `transition-property: all`, and a form that becomes visible would
// then appear one nesting level per frame: for a moment its button has no label.
base('a form appears at once with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/guide/web-app-cost');
  await expect(page.locator('[data-guide-form][data-ready]')).toBeVisible();

  const visibility = await page.evaluate(() => {
    const form = document.querySelector('[data-guide-form]');
    const label = form?.querySelector('button[type="submit"] .button__label');
    if (!form || !label) return null;
    form.removeAttribute('data-ready');
    for (const animation of form.getAnimations({ subtree: true })) animation.finish();
    const before = getComputedStyle(label).visibility;
    form.setAttribute('data-ready', '');
    return { before, after: getComputedStyle(label).visibility };
  });
  expect(visibility).toEqual({ before: 'hidden', after: 'visible' });
});
