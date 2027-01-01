import type { Page } from '@playwright/test';

import { NO_TAB_TO_LINKS, shiftTabKey, tabKey, tabReachesLinks } from '../fixtures/keyboard';
import { expect, test } from '../fixtures/stable';

// Mobile menu (P1.LAY.05): opens from the header toggle below 1024 px, as a fullscreen dialog.
// Keyboard parts need a hardware keyboard, so the phone projects skip them; the rest uses click,
// which the phone projects deliver as a touch tap.
const toggle = (page: Page) => page.getByRole('button', { name: 'Open menu' });
const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' });

test.describe('Mobile menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/');
  });

  test('is closed at first, with a collapsed toggle that names the dialog', async ({ page }) => {
    await expect(menu(page)).toBeHidden();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle(page)).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(toggle(page)).toHaveAttribute('aria-controls', 'mobile-menu');
  });

  test('opens by click or tap, fills the screen and locks the page scroll', async ({ page }) => {
    await toggle(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');

    const box = await menu(page).boundingBox();
    expect(box).toMatchObject({ x: 0, y: 0, width: 375, height: 700 });
    await expect(page.locator('html')).toHaveAttribute('data-scroll-lock', /.+/);
    await expect(
      menu(page).getByRole('navigation', { name: 'Mobile' }).getByRole('link'),
    ).toHaveText(['Work', 'Services', 'About', 'Process', 'Estimate']);
    await expect(menu(page).getByRole('link', { name: 'Book a call' })).toBeVisible();
  });

  test('closes with the X button and gives focus back to the toggle', async ({ page }) => {
    await toggle(page).click();
    await menu(page).getByRole('button', { name: 'Close menu' }).click();
    await expect(menu(page)).toBeHidden();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle(page)).toBeFocused();
    await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock', /.*/);
  });

  test('a tap on a link navigates and the menu is closed on the next page', async ({ page }) => {
    await toggle(page).click();
    await menu(page).getByRole('link', { name: 'Estimate' }).click();
    await expect(page).toHaveURL(/\/estimate(\?|$)/);
    await expect(menu(page)).toBeHidden();
    await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock', /.*/);
    await toggle(page).click();
    const nav = menu(page).getByRole('navigation', { name: 'Mobile' });
    await expect(nav.getByRole('link', { name: 'Estimate' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(nav.locator('[aria-current]')).toHaveCount(1);
    await expect
      .poll(() =>
        nav
          .locator('a[href="/estimate"] .link__label')
          .evaluate((el) => getComputedStyle(el).backgroundSize.startsWith('100%')),
      )
      .toBe(true);
  });

  test('a link to the current page closes the menu too', async ({ page }) => {
    await toggle(page).click();
    await menu(page).getByRole('link', { name: 'Zijad Lejlić, home' }).click();
    await expect(menu(page)).toBeHidden();
  });

  test('closes when the window grows to the desktop header', async ({ page }) => {
    await toggle(page).click();
    await expect(menu(page)).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(menu(page)).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock', /.*/);
  });

  // Below 23em the header drops its own CTA; that rule used to reach the menu's CTA too, because
  // the dialog sits inside the header's action row (fixed in P1.LAY.12).
  test('keeps the CTA in the menu at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 600 });
    await toggle(page).click();
    await expect(menu(page).getByRole('link', { name: 'Book a call' })).toBeVisible();
  });

  test('has no horizontal overflow open, at 320 and 375 px', async ({ page }) => {
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 600 });
      await toggle(page).click();
      const overflow = await page.evaluate(() => {
        const dialog = document.getElementById('mobile-menu');
        const panel = dialog?.querySelector('.mobile-menu__panel');
        return {
          page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          panel: panel ? panel.scrollWidth - panel.clientWidth : -1,
        };
      });
      expect(overflow).toEqual({ page: 0, panel: 0 });
      await menu(page).getByRole('button', { name: 'Close menu' }).click();
    }
  });
});

test.describe('Mobile menu, keyboard', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'Needs a hardware keyboard.');
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/');
  });

  test('opens with Enter, traps Tab, closes with Esc and returns focus', async ({
    page,
    browserName,
  }) => {
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    const tab = tabKey(browserName);
    const shiftTab = shiftTabKey(browserName);

    await toggle(page).focus();
    await page.keyboard.press('Enter');
    await expect(menu(page)).toBeVisible();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');

    // Tab order inside: wordmark, X, the five links, the CTA; then it wraps to the wordmark.
    const names = [
      'Zijad Lejlić, home',
      'Close menu',
      'Work',
      'Services',
      'About',
      'Process',
      'Estimate',
      'Book a call',
    ];
    const seen: string[] = [];
    for (let i = 0; i < names.length; i += 1) {
      seen.push(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute('aria-label') ??
            document.activeElement?.textContent?.trim() ??
            '',
        ),
      );
      await page.keyboard.press(tab);
    }
    expect(seen).toEqual(names);
    // After the last stop, focus is back on the first one, not on the page behind.
    expect(
      await page.evaluate(() =>
        document.getElementById('mobile-menu')?.contains(document.activeElement),
      ),
    ).toBe(true);
    await page.keyboard.press(shiftTab);
    await expect(menu(page).getByRole('link', { name: 'Book a call' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle(page)).toBeFocused();
  });

  test('opens a link with Enter and the menu is gone on the next page', async ({ page }) => {
    await toggle(page).focus();
    await page.keyboard.press('Enter');
    await menu(page).getByRole('link', { name: 'Estimate' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/estimate(\?|$)/);
    await expect(menu(page)).toBeHidden();
  });
});

test.describe('Mobile menu, motion and no script', () => {
  test('with reduced motion it opens without moving the links', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/');
    await toggle(page).click();
    await expect(menu(page)).toBeVisible();
    const durations = await page.evaluate(() =>
      [...document.querySelectorAll('.mobile-menu__item')].map(
        (el) => getComputedStyle(el).transitionDuration,
      ),
    );
    // The stable fixture runs with reducedMotion: 'reduce' (motion.css cuts every duration).
    for (const value of durations) expect(parseFloat(value)).toBeLessThan(0.001);
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('shows the links in the header instead of the toggle', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 700 });
      await page.goto('/');
      await expect(toggle(page)).toBeHidden();
      await expect(
        page.locator('header.site-header').getByRole('link', { name: 'Estimate' }),
      ).toBeVisible();
      await expect(
        page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Blog' }),
      ).toHaveCount(0);
    });
  });
});
