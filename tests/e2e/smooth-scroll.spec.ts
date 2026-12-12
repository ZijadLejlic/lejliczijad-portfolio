// Lenis smooth scroll (P1.LAY.10, tech.md §8) on the harness at /_dev/smooth-scroll/one|two (dev
// and preview builds only). Imports `test` from Playwright directly: the stable fixture forces
// reduced motion, which is exactly when Lenis must stay off.
//
// "Gotovo kad": Space, PageDown, Home/End and #anchor work, with Lenis running on desktop.
import { expect, test, type Page } from '@playwright/test';

import { NO_TAB_TO_LINKS, tabKey, tabReachesLinks } from '../fixtures/keyboard';

const ONE = '/_dev/smooth-scroll/one?fx=off';
// Lenis rounds to whole pixels; native keyboard scrolling may stop half a pixel short.
const TOLERANCE = 2;

/** Resolves once the page has not moved for 12 frames: any glide or native smooth scroll ended. */
async function settle(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        let last = window.scrollY;
        let still = 0;
        const tick = (): void => {
          if (window.scrollY === last) still += 1;
          else {
            still = 0;
            last = window.scrollY;
          }
          if (still >= 12) resolve(true);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY);
const maxScroll = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

/** Puts the pointer over the page gutter, away from the scrollable box and the links. */
async function pointAtPage(page: Page): Promise<void> {
  await page.mouse.move(8, 500);
}

async function openWithLenis(page: Page, url = ONE): Promise<void> {
  await page.goto(url);
  await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/);
  await pointAtPage(page);
}

test.describe('Smooth scroll on desktop', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, 'Lenis runs only with a mouse or trackpad.');
  });

  test('the wheel glides instead of jumping', async ({ page }) => {
    await openWithLenis(page);
    await page.mouse.wheel(0, 800);

    // A few frames in, the page is on its way but not there yet.
    const midway = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.scrollY)));
        }),
    );
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(800 - TOLERANCE);

    await settle(page);
    expect(Math.abs((await scrollY(page)) - 800)).toBeLessThanOrEqual(TOLERANCE);
  });

  test('End, Home, PageDown and Space scroll natively, even mid-glide', async ({ page }) => {
    await openWithLenis(page);
    const max = await maxScroll(page);

    // End pressed while the wheel glide still runs: the page must end at the bottom, not at the
    // wheel's target.
    await page.mouse.wheel(0, 300);
    await page.keyboard.press('End');
    await settle(page);
    expect(Math.abs((await scrollY(page)) - max)).toBeLessThanOrEqual(TOLERANCE);

    await page.mouse.wheel(0, -300);
    await page.keyboard.press('Home');
    await settle(page);
    expect(await scrollY(page)).toBeLessThanOrEqual(TOLERANCE);

    await page.keyboard.press('PageDown');
    await settle(page);
    const afterPageDown = await scrollY(page);
    expect(afterPageDown).toBeGreaterThan(100);

    await page.keyboard.press('Space');
    await settle(page);
    expect(await scrollY(page)).toBeGreaterThan(afterPageDown + 100);
  });

  test('an #anchor link jumps to its section and the page stays there', async ({ page }) => {
    await openWithLenis(page);
    const anchor = page.locator('[data-ss-anchor="third"]');
    await anchor.focus();

    // Enter on the link while a wheel glide is under way.
    await page.mouse.wheel(0, 200);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#third$/);
    await settle(page);

    const top = await page.locator('#third').evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(top)).toBeLessThanOrEqual(TOLERANCE);

    // Nothing pulls it back afterwards.
    await page.waitForTimeout(400);
    const later = await page.locator('#third').evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(later)).toBeLessThanOrEqual(TOLERANCE);
  });

  test('the skip link still moves focus into <main>', async ({ page, browserName }) => {
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    await openWithLenis(page);
    await page.keyboard.press(tabKey(browserName));
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
  });

  test('a navigation starts at the top and Back restores the position', async ({ page }) => {
    await openWithLenis(page);
    await page.mouse.wheel(0, 1200);
    await settle(page);

    // Leave mid-glide: the router saves the position at the click and must not be overridden.
    await page.mouse.wheel(0, 600);
    const leftAt = await page.evaluate(() => {
      document.querySelector<HTMLAnchorElement>('[data-ss-other]')?.click();
      return window.scrollY;
    });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Two/);
    await settle(page);
    expect(await scrollY(page)).toBeLessThanOrEqual(TOLERANCE);
    await page.waitForTimeout(400);
    expect(await scrollY(page)).toBeLessThanOrEqual(TOLERANCE);

    // The same instance keeps working on the new page.
    await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/);
    await page.mouse.wheel(0, 500);
    await settle(page);
    expect(Math.abs((await scrollY(page)) - 500)).toBeLessThanOrEqual(TOLERANCE);

    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/One/);
    await settle(page);
    expect(Math.abs((await scrollY(page)) - leftAt)).toBeLessThanOrEqual(TOLERANCE);
  });

  test('a scrollable box under the pointer scrolls itself, not the page', async ({ page }) => {
    await openWithLenis(page);
    const box = page.locator('[data-ss-box]');
    await box.hover();
    await page.mouse.wheel(0, 200);
    await settle(page);

    expect(await box.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await scrollY(page)).toBe(0);
  });

  test('an open dialog locks the page; its own content still scrolls', async ({ page }) => {
    await openWithLenis(page);
    const html = page.locator('html');

    await page.locator('[data-ss-open-modal]').click();
    await expect(page.locator('#ss-modal')).toBeVisible();
    await expect(html).toHaveClass(/lenis-stopped/);

    await pointAtPage(page);
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(300);
    expect(await scrollY(page)).toBe(0);

    const box = page.locator('[data-ss-modal-box]');
    await box.hover();
    await page.mouse.wheel(0, 200);
    await settle(page);
    expect(await box.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await scrollY(page)).toBe(0);

    await page.locator('[data-ss-close-modal]').click();
    await expect(html).not.toHaveClass(/lenis-stopped/);
    await pointAtPage(page);
    await page.mouse.wheel(0, 400);
    await settle(page);
    expect(Math.abs((await scrollY(page)) - 400)).toBeLessThanOrEqual(TOLERANCE);
  });

  test('turning reduced motion on mid-visit removes Lenis', async ({ page }) => {
    await openWithLenis(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)lenis(\s|$)/);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/);
  });
});

test.describe('Smooth scroll stays off', () => {
  test('with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(ONE);
    await page.waitForLoadState('load');
    await page.waitForTimeout(300);
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)lenis(\s|$)/);
    expect(await page.evaluate(() => 'lenisVersion' in window)).toBe(false);
  });

  test('on touch devices', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Touch projects only.');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(ONE);
    await page.waitForLoadState('load');
    await page.waitForTimeout(300);
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)lenis(\s|$)/);
    expect(await page.evaluate(() => 'lenisVersion' in window)).toBe(false);
  });
});
