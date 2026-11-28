// Cursor spec (P1.FX.16): imports `test` from Playwright directly, because the stable fixture
// forces `?fx=off` and the project default is reduced motion, which switches the cursor off.
// /_dev/cursor exists in dev and preview builds only (src/lib/dev-pages.ts).
import { expect, test, type Page } from '@playwright/test';

const DOT = '.cursor-dot';
const RING = '.cursor-ring';
const SETTLE_MS = 1200;

declare global {
  interface Window {
    __rafRequests: number;
  }
}

test.use({ reducedMotion: 'no-preference' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__rafRequests = 0;
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      window.__rafRequests += 1;
      return request(callback);
    };
  });
});

function translate(page: Page, selector: string): Promise<{ x: number; y: number } | null> {
  return page.evaluate((sel) => {
    const element = document.querySelector<HTMLElement>(sel);
    const match = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px, 0(?:px)?\)/.exec(
      element?.style.transform ?? '',
    );
    return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
  }, selector);
}

test.describe('with a mouse', () => {
  test.skip(({ hasTouch }) => hasTouch, 'touch devices get no cursor (covered below)');

  test('appears on the first move and follows the pointer: the dot exactly, the ring with inertia', async ({
    page,
  }) => {
    await page.goto('/_dev/cursor');
    await expect(page.locator(DOT)).toHaveCount(1);
    await expect(page.locator(DOT)).not.toHaveAttribute('data-cursor-visible', '');

    await page.mouse.move(200, 200);
    await expect(page.locator(DOT)).toHaveAttribute('data-cursor-visible', '');
    // The first move snaps both parts onto the pointer; the ring never sweeps in from the corner.
    await expect.poll(() => translate(page, RING)).toEqual({ x: 200, y: 200 });

    await page.mouse.move(600, 500);
    await expect.poll(() => translate(page, DOT)).toEqual({ x: 600, y: 500 });
    const ring = await translate(page, RING);
    expect(ring).not.toBeNull();
    // Moving 400 px, the ring cannot have reached the pointer within a frame or two.
    expect(Math.hypot((ring?.x ?? 0) - 600, (ring?.y ?? 0) - 500)).toBeGreaterThan(0);
    await expect
      .poll(() => translate(page, RING), { timeout: SETTLE_MS * 2 })
      .toEqual({ x: 600, y: 500 });
  });

  test('moves with transform only, never with layout properties', async ({ page }) => {
    await page.goto('/_dev/cursor');
    await page.mouse.move(120, 140);
    await page.mouse.move(640, 360);
    for (const selector of [DOT, RING]) {
      const inline = await page.locator(selector).getAttribute('style');
      expect(inline).toMatch(/^transform: translate3d\([^)]*\);?$/);
    }
    const position = await page.locator(RING).evaluate((element) => {
      const style = getComputedStyle(element);
      return { position: style.position, pointerEvents: style.pointerEvents };
    });
    expect(position).toEqual({ position: 'fixed', pointerEvents: 'none' });
  });

  test('stops requesting frames once the ring has settled', async ({ page }) => {
    await page.goto('/_dev/cursor');
    await page.mouse.move(100, 100);
    await page.mouse.move(700, 400);
    await expect
      .poll(() => translate(page, RING), { timeout: SETTLE_MS * 2 })
      .toEqual({ x: 700, y: 400 });

    const before = await page.evaluate(() => window.__rafRequests);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.__rafRequests)).toBe(before);
  });

  test('steps aside over text fields and comes back over everything else', async ({ page }) => {
    await page.goto('/_dev/cursor');
    await page.mouse.move(20, 20);
    await expect(page.locator(DOT)).toHaveAttribute('data-cursor-visible', '');

    for (const selector of ['#cursor-text', '#cursor-area', '#cursor-select', '#cursor-edit']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      await page.mouse.move((box?.x ?? 0) + 10, (box?.y ?? 0) + 10);
      await expect(page.locator(DOT), selector).toHaveAttribute('data-cursor-hidden', '');
      await expect(page.locator(RING), selector).toHaveAttribute('data-cursor-hidden', '');
      await expect(page.locator(RING), selector).toHaveCSS('opacity', '0');
    }

    for (const selector of ['#cursor-button', '#cursor-link', '#cursor-btn']) {
      const box = await page.locator(selector).boundingBox();
      await page.mouse.move((box?.x ?? 0) + 10, (box?.y ?? 0) + 10);
      await expect(page.locator(DOT), selector).not.toHaveAttribute('data-cursor-hidden', '');
    }
    await expect(page.locator(RING)).toHaveCSS('opacity', '1');
  });

  test('fades out when the pointer leaves the window', async ({ page }) => {
    await page.goto('/_dev/cursor');
    await page.mouse.move(300, 300);
    await expect(page.locator(RING)).toHaveAttribute('data-cursor-visible', '');
    await page.evaluate(() =>
      document.documentElement.dispatchEvent(new PointerEvent('pointerleave')),
    );
    await expect(page.locator(RING)).not.toHaveAttribute('data-cursor-visible', '');
    await page.mouse.move(310, 310);
    await expect(page.locator(RING)).toHaveAttribute('data-cursor-visible', '');
  });

  test('does not capture clicks and keeps the system cursor', async ({ page }) => {
    await page.goto('/_dev/cursor');
    await page.mouse.move(300, 300);
    const cursor = await page
      .locator('#cursor-btn')
      .evaluate((element) => getComputedStyle(element).cursor);
    expect(cursor).not.toBe('none');
    await page.locator('#cursor-text').click();
    await expect(page.locator('#cursor-text')).toBeFocused();
  });

  test('is removed when reduced motion is switched on, and comes back when it is switched off', async ({
    page,
  }) => {
    await page.goto('/_dev/cursor');
    await page.mouse.move(100, 100);
    await expect(page.locator(DOT)).toHaveCount(1);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator(DOT)).toHaveCount(0);
    await expect(page.locator(RING)).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator(DOT)).toHaveCount(1);
    await page.mouse.move(150, 150);
    await expect(page.locator(DOT)).toHaveAttribute('data-cursor-visible', '');
  });

  test('logs nothing to the console', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/_dev/cursor');
    await page.mouse.move(100, 100);
    await page.mouse.move(400, 300);
    await page.waitForTimeout(300);
    expect(problems).toEqual([]);
  });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('creates no cursor elements', async ({ page }) => {
    await page.goto('/_dev/cursor');
    await page.mouse.move(100, 100);
    await expect(page.locator(DOT)).toHaveCount(0);
    await expect(page.locator(RING)).toHaveCount(0);
  });
});

test.describe('on a touch device', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'desktop projects cover the mouse');

  test('creates no cursor elements', async ({ page }) => {
    await page.goto('/_dev/cursor');
    await expect(page.locator('#cursor-text')).toBeVisible();
    await expect(page.locator(DOT)).toHaveCount(0);
    await expect(page.locator(RING)).toHaveCount(0);
  });
});
