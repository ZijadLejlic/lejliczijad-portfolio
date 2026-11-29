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

  test.describe('states (P1.FX.17)', () => {
    const LABEL = '.cursor-label';
    const cases = [
      { selector: '#state-view', state: 'view', label: 'View' },
      { selector: '#state-play', state: 'play', label: 'Play' },
      { selector: '#state-drag', state: 'drag', label: 'Drag' },
      { selector: '#state-open', state: 'open', label: 'Open' },
    ] as const;

    async function moveOnto(page: Page, selector: string): Promise<void> {
      // The targets sit below the fold, and a mouse move outside the viewport hits nothing.
      await page.locator(selector).scrollIntoViewIfNeeded();
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      await page.mouse.move((box?.x ?? 0) + 12, (box?.y ?? 0) + 12);
    }

    for (const { selector, state, label } of cases) {
      test(`${state}: grows the ring, shows "${label}" and leaves again`, async ({ page }) => {
        await page.goto('/_dev/cursor');
        await page.mouse.move(5, 5);
        await expect(page.locator(RING)).not.toHaveAttribute('data-cursor-state', /.*/);
        await expect(page.locator(LABEL)).toHaveCSS('opacity', '0');

        await moveOnto(page, selector);
        for (const part of [DOT, RING, LABEL]) {
          await expect(page.locator(part)).toHaveAttribute('data-cursor-state', state);
        }
        await expect(page.locator(LABEL)).toHaveText(label);
        await expect(page.locator(LABEL)).toHaveCSS('opacity', '1');
        await expect(page.locator(DOT)).toHaveCSS('opacity', '0');
        // The ring box itself must not grow: scaling it would multiply its translate3d position.
        await expect
          .poll(async () => {
            const box = await page.locator(RING).boundingBox();
            const at = await translate(page, RING);
            return box && at ? { w: box.width, x: box.x - at.x } : null;
          })
          .toEqual({ w: 36, x: -18 });
        await expect
          .poll(() => page.locator(RING).evaluate((el) => getComputedStyle(el, '::after').scale))
          .toBe('2.4');

        await page.mouse.move(5, 5);
        await expect(page.locator(RING)).not.toHaveAttribute('data-cursor-state', /.*/);
        await expect(page.locator(LABEL)).toHaveCSS('opacity', '0');
        await expect(page.locator(DOT)).toHaveCSS('opacity', '1');
        await expect
          .poll(() => page.locator(RING).evaluate((el) => getComputedStyle(el, '::after').scale))
          .toBe('1');
      });
    }

    test('the label is decorative and follows the ring with transform only', async ({ page }) => {
      await page.goto('/_dev/cursor');
      await moveOnto(page, '#state-view');
      await expect(page.locator(LABEL)).toHaveAttribute('aria-hidden', 'true');
      await expect(page.locator(LABEL)).toHaveCSS('pointer-events', 'none');
      await expect.poll(() => translate(page, LABEL)).toEqual(await translate(page, RING));
      expect(await page.locator(LABEL).getAttribute('style')).toMatch(
        /^transform: translate3d\([^)]*\);?$/,
      );
    });

    test('the nearest [data-cursor] wins, and an unknown value means no state', async ({
      page,
    }) => {
      await page.goto('/_dev/cursor');
      await moveOnto(page, '#state-nested');
      await expect(page.locator(RING)).toHaveAttribute('data-cursor-state', 'drag');
      await moveOnto(page, '#state-view');
      await expect(page.locator(RING)).toHaveAttribute('data-cursor-state', 'view');
      await moveOnto(page, '#state-invalid');
      await expect(page.locator(RING)).not.toHaveAttribute('data-cursor-state', /.*/);
      await moveOnto(page, '#state-plain');
      await expect(page.locator(RING)).not.toHaveAttribute('data-cursor-state', /.*/);
    });

    test('hides the native pointer on play and drag targets only, and only while running', async ({
      page,
    }) => {
      await page.goto('/_dev/cursor');
      await page.mouse.move(5, 5);
      const nativeCursor = (selector: string): Promise<string> =>
        page.locator(selector).evaluate((el) => getComputedStyle(el).cursor);

      expect(await nativeCursor('#state-play')).toBe('none');
      expect(await nativeCursor('#state-drag')).toBe('none');
      expect(await nativeCursor('#state-view')).not.toBe('none');
      expect(await nativeCursor('#state-open')).not.toBe('none');

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(page.locator(DOT)).toHaveCount(0);
      expect(await nativeCursor('#state-play')).not.toBe('none');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await expect(page.locator(DOT)).toHaveCount(1);
      expect(await nativeCursor('#state-play')).toBe('none');
    });

    test('the state clears when the pointer leaves the window', async ({ page }) => {
      await page.goto('/_dev/cursor');
      await moveOnto(page, '#state-play');
      await expect(page.locator(RING)).toHaveAttribute('data-cursor-state', 'play');
      await page.evaluate(() =>
        document.documentElement.dispatchEvent(new PointerEvent('pointerleave')),
      );
      await expect(page.locator(RING)).not.toHaveAttribute('data-cursor-state', /.*/);
    });

    test('a state never appears over a text field inside a target', async ({ page }) => {
      await page.goto('/_dev/cursor');
      await page.evaluate(() => {
        const field = document.createElement('input');
        field.id = 'state-field';
        field.type = 'text';
        document.querySelector('#state-view')?.append(field);
      });
      await moveOnto(page, '#state-field');
      await expect(page.locator(RING)).toHaveAttribute('data-cursor-hidden', '');
      await expect(page.locator(RING)).not.toHaveAttribute('data-cursor-state', /.*/);
    });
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
