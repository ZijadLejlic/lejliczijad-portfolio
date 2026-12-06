import { expect, test, type Locator, type Page } from '@playwright/test';

// Magnetic effect (P1.FX.18) on the Button gallery. This spec imports `test` from Playwright
// itself, not the stable fixture, because that fixture forces reduced motion, which switches the
// effect off. `?fx=off` is added by hand for the same reason as in the other FX specs: the vortex
// is not under test and must not compete for the main thread.
const URL = '/_dev/ui?fx=off#button';
const MAX_OFFSET_PX = 12;

test.use({ reducedMotion: 'no-preference' });

function inner(button: Locator): Locator {
  return button.locator('.button__inner');
}

async function transformOf(button: Locator): Promise<string> {
  return inner(button).evaluate((element) => (element as HTMLElement).style.transform);
}

async function translation(button: Locator): Promise<{ x: number; y: number } | null> {
  const value = await transformOf(button);
  const match = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(value);
  return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
}

async function centerOf(button: Locator): Promise<{ x: number; y: number }> {
  const box = await button.boundingBox();
  if (!box) throw new Error('Button has no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function openGallery(page: Page): Promise<void> {
  await page.goto(URL);
  await page.locator('[data-testid="magnetic-primary"]').scrollIntoViewIfNeeded();
}

test.describe('Magnetic button, mouse', () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, 'Touch devices have no hover; covered below.');
  });

  test('leans toward the pointer, stays in its box and springs back', async ({ page }) => {
    await openGallery(page);
    const button = page.locator('[data-testid="magnetic-primary"]');
    const before = await button.boundingBox();
    const neighbor = await page.locator('[data-testid="magnetic-secondary"]').boundingBox();
    const center = await centerOf(button);

    await page.mouse.move(center.x - 60, center.y - 60); // outside: nothing happens
    await page.mouse.move(center.x + 40, center.y + 5, { steps: 6 });

    await expect.poll(async () => (await translation(button))?.x ?? 0).toBeGreaterThan(5);
    const pulled = await translation(button);
    expect(pulled).not.toBeNull();
    expect(Math.hypot(pulled?.x ?? 0, pulled?.y ?? 0)).toBeLessThanOrEqual(MAX_OFFSET_PX + 1);
    // Moves toward the pointer on both axes. The pointer is only 5 px below center, so the spring's
    // overshoot can dip a little negative on a slow runner; the tolerance covers that.
    expect(pulled?.y ?? 0).toBeGreaterThanOrEqual(-3);
    // Only the inner wrapper moves: the button and its neighbor keep their boxes (no layout shift).
    expect(await button.boundingBox()).toEqual(before);
    expect(await page.locator('[data-testid="magnetic-secondary"]').boundingBox()).toEqual(
      neighbor,
    );
    await expect(inner(button)).toHaveCSS('will-change', 'transform');

    await page.mouse.move(center.x - 300, center.y - 200);

    // Back in place: the transform is removed, not left at translate(0, 0).
    await expect.poll(() => transformOf(button), { timeout: 4000 }).toBe('');
    await expect(inner(button)).toHaveCSS('will-change', 'auto');
    expect(await button.boundingBox()).toEqual(before);
  });

  test('a disabled magnetic button does not move', async ({ page }) => {
    await openGallery(page);
    const button = page.locator('[data-testid="magnetic-disabled"]');
    const center = await centerOf(button);
    await page.mouse.move(center.x - 30, center.y, { steps: 4 });
    await page.mouse.move(center.x + 10, center.y + 4, { steps: 4 });
    await page.waitForTimeout(250);
    expect(await transformOf(button)).toBe('');
  });

  test('a button without the magnetic prop does not move', async ({ page }) => {
    await openGallery(page);
    const button = page
      .locator('[data-demo="button"]')
      .getByRole('button', { name: 'Medium' })
      .first();
    await button.scrollIntoViewIfNeeded();
    const center = await centerOf(button);
    await page.mouse.move(center.x + 10, center.y + 4, { steps: 4 });
    await page.waitForTimeout(250);
    expect(await transformOf(button)).toBe('');
  });

  test('keyboard focus does not move it', async ({ page }) => {
    await openGallery(page);
    const button = page.locator('[data-testid="magnetic-primary"]');
    await button.focus();
    await page.waitForTimeout(250);
    expect(await transformOf(button)).toBe('');
  });

  test('stays off with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openGallery(page);
    const button = page.locator('[data-testid="magnetic-primary"]');
    const center = await centerOf(button);
    await page.mouse.move(center.x - 20, center.y, { steps: 4 });
    await page.mouse.move(center.x + 40, center.y + 5, { steps: 4 });
    await page.waitForTimeout(300);
    expect(await transformOf(button)).toBe('');
  });

  test('switching reduced motion on while hovering snaps back at once', async ({ page }) => {
    await openGallery(page);
    const button = page.locator('[data-testid="magnetic-primary"]');
    const center = await centerOf(button);
    await page.mouse.move(center.x - 20, center.y, { steps: 4 });
    await page.mouse.move(center.x + 40, center.y + 5, { steps: 4 });
    await expect.poll(async () => (await translation(button))?.x ?? 0).toBeGreaterThan(5);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(() => transformOf(button)).toBe('');
  });
});

test.describe('Magnetic button, touch', () => {
  test('does nothing without a hovering fine pointer', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Desktop projects have hover.');
    await openGallery(page);
    const button = page.locator('[data-testid="magnetic-primary"]');
    const center = await centerOf(button);
    await page.mouse.move(center.x - 20, center.y, { steps: 4 });
    await page.mouse.move(center.x + 40, center.y + 5, { steps: 4 });
    await page.waitForTimeout(300);
    expect(await transformOf(button)).toBe('');
  });
});
