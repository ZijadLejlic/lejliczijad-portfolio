import type { Page } from '@playwright/test';

import { NO_TAB_TO_LINKS, tabKey, tabReachesLinks } from '../fixtures/keyboard';
import { expect, test } from '../fixtures/stable';

// Header (P1.LAY.03) on the Home page, which uses BaseLayout without overriding the header slot.
// The axe pass for every page is P1.QA.03 (needs @axe-core/playwright).
const header = 'header.site-header';
const WIDTHS = [1024, 1280, 1920] as const;

test.describe('Header', () => {
  test('is the page banner with the wordmark, primary nav and CTA', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Zijad Lejlić, home' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav.getByRole('link')).toHaveText([
      'Work',
      'Services',
      'About',
      'Process',
      'Estimate',
    ]);
    // On Home the CTA is hidden next to the hero (P1.LAY.12), so find it by markup, not by role.
    await expect(page.locator(`${header} .site-header__echo--cta a`)).toHaveAttribute(
      'href',
      '/contact',
    );
  });

  // Home hides the header's badge and CTA next to the hero (P1.LAY.12), so the layout rules are
  // checked on a page without a hero.
  test('shows the availability badge from 1280 px and hides it below', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/contact');
    await expect(page.locator(`${header} .site-header__badge`)).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(page.locator(`${header} .site-header__badge`)).toBeHidden();
  });

  test('swaps the link list for the menu toggle below 1024 px (menu: mobile-menu.spec.ts)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/contact');
    await expect(page.locator(`${header} .site-header__nav`)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
    await expect(page.locator(header).getByRole('link', { name: 'Book a call' })).toBeVisible();
  });

  for (const width of [320, 375, 768, ...WIDTHS]) {
    test(`stays inside the margins at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');

      const overflow = await page.evaluate(() => {
        const root = document.documentElement;
        const viewport = root.clientWidth;
        const outside = [...document.querySelectorAll('.site-header *')]
          .filter((el) => el.getClientRects().length > 0)
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.right > viewport + 0.5 || box.left < -0.5;
          })
          .map((el) => el.className || el.tagName);
        return { scrollWidth: root.scrollWidth, viewport, outside };
      });
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.viewport);
      expect(overflow.outside).toEqual([]);
    });
  }

  test('Tab order after the skip link is wordmark, nav links, CTA', async ({
    page,
    isMobile,
    browserName,
  }) => {
    test.skip(isMobile, 'Needs a hardware keyboard.');
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/contact');
    const tab = tabKey(browserName);

    const order: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press(tab);
      order.push(
        await page.evaluate(
          () => (document.activeElement as HTMLElement).textContent?.trim() ?? '',
        ),
      );
    }
    expect(order.slice(0, 8)).toEqual([
      'Skip to main content',
      'Zijad Lejlić',
      'Work',
      'Services',
      'About',
      'Process',
      'Estimate',
      'Book a call',
    ]);
  });

  test('the current link keeps its underline drawn', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await nav.getByRole('link', { name: 'Estimate' }).click();
    await expect(page).toHaveURL(/\/estimate(\?|$)/);
    await expect(nav.getByRole('link', { name: 'Estimate' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(nav.locator('[aria-current]')).toHaveCount(1);
    const label = nav.locator('a[href="/estimate"] .link__label');
    // background-size transitions (link.css), so wait for it to settle.
    await expect
      .poll(() => label.evaluate((el) => getComputedStyle(el).backgroundSize.startsWith('100%')))
      .toBe(true);
  });

  test.describe('scroll behavior', () => {
    const backdrop = (page: Page) =>
      page.locator(header).evaluate((el) => ({
        state: el.getAttribute('data-header-state'),
        opacity: getComputedStyle(el, '::before').opacity,
        transform: getComputedStyle(el).transform,
        top: el.getBoundingClientRect().top,
      }));

    // The Home page is short, so give the page room to scroll.
    const tallPage = async (page: Page) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto('/');
      await page.evaluate(() => {
        const spacer = document.createElement('div');
        spacer.style.height = '4000px';
        document.querySelector('main')?.append(spacer);
      });
    };

    const scrollTo = async (page: Page, y: number) => {
      await page.evaluate((target) => window.scrollTo(0, target), y);
      // One frame for the controller, then the transition (transform 400 ms, reduced motion 0).
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
    };

    test('is transparent at the top and gets a backdrop once the page scrolls', async ({
      page,
    }) => {
      await tallPage(page);
      expect((await backdrop(page)).state).toBe('top');
      await expect.poll(async () => (await backdrop(page)).opacity).toBe('0');

      await scrollTo(page, 300);
      await expect.poll(async () => (await backdrop(page)).opacity).toBe('1');
    });

    test('hides on scroll down and comes back on scroll up', async ({ page }) => {
      await tallPage(page);
      await scrollTo(page, 600);
      await scrollTo(page, 900);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'hidden');
      await expect.poll(async () => (await backdrop(page)).top).toBeLessThan(-40);

      await scrollTo(page, 850);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'shown');
      await expect.poll(async () => (await backdrop(page)).top).toBe(0);
    });

    test('returns to transparent when scrolled back to the top', async ({ page }) => {
      await tallPage(page);
      await scrollTo(page, 900);
      await scrollTo(page, 0);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'top');
    });

    test('keyboard focus inside a hidden header brings it back', async ({ page, isMobile }) => {
      test.skip(isMobile, 'Needs a hardware keyboard.');
      await tallPage(page);
      await scrollTo(page, 600);
      await scrollTo(page, 900);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'hidden');

      await page
        .getByRole('navigation', { name: 'Primary' })
        .getByRole('link', { name: 'Estimate' })
        .focus();
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'shown');
    });

    test('does not change layout: the header keeps its space in the flow', async ({ page }) => {
      await tallPage(page);
      const before = await page
        .locator('main')
        .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      await scrollTo(page, 900);
      const after = await page
        .locator('main')
        .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      expect(after).toBe(before);
    });

    test('starts over on each page after a client-side navigation', async ({ page }) => {
      // The lifecycle harness pages use BaseLayout, so they carry the real header.
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto('/_dev/lifecycle/one');
      const addRoom = () =>
        page.evaluate(() => {
          const spacer = document.createElement('div');
          spacer.style.height = '4000px';
          document.querySelector('main')?.append(spacer);
        });
      await addRoom();
      await scrollTo(page, 600);
      await scrollTo(page, 900);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'hidden');

      await page.locator('[data-lc-link]').evaluate((link) => (link as HTMLElement).click());
      await expect(page).toHaveURL(/\/_dev\/lifecycle\/two/);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'top');

      // The new page's header is wired up, and the old page's listener is gone.
      await addRoom();
      await scrollTo(page, 600);
      await scrollTo(page, 900);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'hidden');
      await scrollTo(page, 800);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'shown');
    });
  });

  // No duplicates next to the hero (P1.LAY.12): on Home the header's badge and CTA stay hidden while
  // the hero (which has its own) is on screen, and fade in once it has scrolled away.
  test.describe('next to the hero', () => {
    const cta = (page: Page) => page.locator(header).getByRole('link', { name: 'Book a call' });
    const badge = (page: Page) => page.locator(`${header} .site-header__badge`);

    const frames = (page: Page) =>
      page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );

    const scrollTo = async (page: Page, y: number) => {
      await page.evaluate((target) => window.scrollTo(0, target), y);
      await frames(page);
    };

    // Copies seen in the first screen: rendered, not visibility: hidden and inside the viewport
    // (the footer repeats both further down; the closed mobile menu is a dialog).
    const visibleCopies = (page: Page) =>
      page.evaluate(() => {
        const seen = (el: Element) => {
          const box = el.getBoundingClientRect();
          return (
            !el.closest('dialog') &&
            box.width > 0 &&
            box.bottom > 0 &&
            box.top < window.innerHeight &&
            getComputedStyle(el).visibility === 'visible'
          );
        };
        const ctas = [...document.querySelectorAll('a')].filter(
          (a) => a.textContent?.trim() === 'Book a call' && seen(a),
        );
        const badges = [...document.querySelectorAll('.badge')].filter(seen);
        return { ctas: ctas.length, badges: badges.length };
      });

    const tallHome = async (page: Page, width = 1280) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await page.evaluate(() => {
        const spacer = document.createElement('div');
        spacer.style.height = '4000px';
        document.querySelector('main')?.append(spacer);
      });
    };

    test('the first screen of Home shows the CTA and the badge once, in the hero', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto('/');
      await expect(cta(page)).toBeHidden();
      await expect(badge(page)).toBeHidden();
      await expect(page.locator('.hero').getByRole('link', { name: 'Book a call' })).toBeVisible();
      expect(await visibleCopies(page)).toEqual({ ctas: 1, badges: 1 });
    });

    test('they fade in once the hero is gone and hide again when it is back', async ({ page }) => {
      await tallHome(page);
      await scrollTo(page, 600);
      await scrollTo(page, 1200);
      // Scrolling up brings the header back; the hero is still off screen.
      await scrollTo(page, 1100);
      await expect(page.locator(header)).toHaveAttribute('data-header-state', 'shown');
      await expect(page.locator(header)).toHaveAttribute('data-hero-passed', '');
      await expect(cta(page)).toBeVisible();
      await expect(badge(page)).toBeVisible();

      await scrollTo(page, 0);
      await expect(page.locator(header)).not.toHaveAttribute('data-hero-passed', /.*/);
      await expect(cta(page)).toBeHidden();
      await expect(badge(page)).toBeHidden();
    });

    test('hidden copies keep their space, so the menu toggle does not move', async ({ page }) => {
      await tallHome(page, 375);
      const toggle = page.getByRole('button', { name: 'Open menu' });
      await expect(cta(page)).toBeHidden();
      const before = await toggle.boundingBox();

      await scrollTo(page, 600);
      await scrollTo(page, 1200);
      await scrollTo(page, 1100);
      await expect(cta(page)).toBeVisible();
      const after = await toggle.boundingBox();
      expect(after?.x).toBe(before?.x);
    });

    test('the hidden CTA is out of the tab order', async ({ page, isMobile, browserName }) => {
      test.skip(isMobile, 'Needs a hardware keyboard.');
      test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto('/');
      const tab = tabKey(browserName);

      // Skip link, wordmark, five nav links and the language switch; the next stop is in the hero.
      for (let i = 0; i < 9; i += 1) await page.keyboard.press(tab);
      const next = await page.evaluate(() => ({
        text: document.activeElement?.textContent?.trim(),
        inHeader: Boolean(document.activeElement?.closest('header')),
      }));
      expect(next).toEqual({ text: 'View work', inHeader: false });
    });

    test('a CTA that has focus stays visible when the hero comes back', async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, 'Needs a hardware keyboard.');
      await tallHome(page);
      await scrollTo(page, 600);
      await scrollTo(page, 1200);
      await cta(page).focus();
      await scrollTo(page, 0);
      await expect(page.locator(header)).not.toHaveAttribute('data-hero-passed', /.*/);
      await expect(cta(page)).toBeFocused();
      await expect(cta(page)).toBeVisible();
    });

    test('pages without a hero are unchanged', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto('/contact');
      await expect(cta(page)).toBeVisible();
      await expect(badge(page)).toBeVisible();
      await expect(page.locator(header)).not.toHaveAttribute('data-hero-passed', /.*/);
    });

    test('fades with motion and switches at once with reduced motion', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto('/');
      const duration = () =>
        page
          .locator(`${header} .site-header__echo--cta`)
          .evaluate((el) => getComputedStyle(el).transitionDuration);
      // The stable fixture runs with reduced motion: every duration collapses (motion.css).
      expect(await duration()).not.toMatch(/0\.2s/);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await expect.poll(duration).toMatch(/^0\.2s/);
    });

    test.describe('without JavaScript', () => {
      test.use({ javaScriptEnabled: false });

      test('Home still shows each element once', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto('/');
        await expect(cta(page)).toBeHidden();
        await expect(badge(page)).toBeHidden();
        await expect(
          page.locator('.hero').getByRole('link', { name: 'Book a call' }),
        ).toBeVisible();
      });
    });
  });
});
