import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../fixtures/stable';

// BeforeAfter slider (P1.DS.24) on the component gallery: mouse, finger and keyboard, plus the
// two-column version without JavaScript.
const root = '[data-demo-group="before-after"] [data-before-after]';

async function open(page: Page): Promise<{ figure: Locator; stage: Locator; handle: Locator }> {
  await page.goto('/_dev/ui#before-after');
  const figure = page.locator(root);
  await expect(figure).toHaveAttribute('data-before-after-state', 'interactive');
  await figure.scrollIntoViewIfNeeded();
  return {
    figure,
    stage: figure.locator('[data-before-after-stage]'),
    handle: figure.getByRole('slider', { name: 'Before and After divider' }),
  };
}

/**
 * Position of the divider line relative to the stage, as a share of its width (0–100). Read after
 * the next frame: WebKit reports the old box until then, because the reduced-motion reset gives
 * every element a 0.01 ms transition.
 */
async function dividerShare(figure: Locator): Promise<number> {
  return figure.evaluate(async (element) => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const stage = element.querySelector('[data-before-after-stage]');
    const handle = element.querySelector('[data-before-after-handle]');
    if (!stage || !handle) return Number.NaN;
    const s = stage.getBoundingClientRect();
    const h = handle.getBoundingClientRect();
    return ((h.left + h.width / 2 - s.left) / s.width) * 100;
  });
}

test.describe('BeforeAfter', () => {
  test('starts in the middle and describes itself to assistive tech', async ({ page }) => {
    const { figure, handle } = await open(page);
    await expect(handle).toBeVisible();
    await expect(handle).toHaveAttribute('aria-valuenow', '50');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Before 50%, After 50%');
    await expect(handle).toHaveAccessibleDescription('Demo comparison of an old and a new screen.');
    expect(await dividerShare(figure)).toBeCloseTo(50, 0);
    // Both images stay in the accessibility tree.
    await expect(figure.getByRole('img', { name: 'Demo old screen' })).toBeAttached();
    await expect(figure.getByRole('img', { name: 'Demo new screen' })).toBeAttached();
  });

  test('moves with the keyboard', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Needs a hardware keyboard.');
    const { figure, handle } = await open(page);
    await handle.focus();

    await page.keyboard.press('ArrowRight');
    await expect(handle).toHaveAttribute('aria-valuenow', '51');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowDown');
    await expect(handle).toHaveAttribute('aria-valuenow', '49');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(handle).toHaveAttribute('aria-valuenow', '59');
    await page.keyboard.press('PageDown');
    await expect(handle).toHaveAttribute('aria-valuenow', '49');
    await page.keyboard.press('End');
    await expect(handle).toHaveAttribute('aria-valuenow', '100');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Before 100%, After 0%');
    expect(await dividerShare(figure)).toBeCloseTo(100, 0);
    await page.keyboard.press('Home');
    await expect(handle).toHaveAttribute('aria-valuenow', '0');

    // The page does not scroll while the handle uses Home, End and the arrows.
    const scrollY = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('ArrowUp');
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  });

  test('is reached with Tab and shows a focus ring', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Needs a hardware keyboard.');
    const { handle } = await open(page);
    await handle.evaluate((element) => {
      // Start from the element right before the handle in tab order.
      const before = document.createElement('button');
      before.textContent = 'start';
      element.closest('[data-before-after]')?.before(before);
      before.focus();
    });
    await page.keyboard.press('Tab');
    await expect(handle).toBeFocused();
    const outline = await handle.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outline).toBe('solid');
  });

  test('follows a mouse drag that starts anywhere on the image', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Mouse test; touch is covered below.');
    const { figure, stage, handle } = await open(page);
    const box = await stage.boundingBox();
    if (!box) throw new Error('Stage has no box.');
    const y = box.y + box.height * 0.3;

    await page.mouse.move(box.x + box.width * 0.8, y);
    await page.mouse.down();
    await expect(handle).toHaveAttribute('aria-valuenow', '80');
    await page.mouse.move(box.x + box.width * 0.25, y, { steps: 5 });
    await expect(handle).toHaveAttribute('aria-valuenow', '25');
    // Dragging past the edge stops at 0 and keeps following, captured, outside the image.
    await page.mouse.move(box.x - 40, y, { steps: 3 });
    await expect(handle).toHaveAttribute('aria-valuenow', '0');
    await page.mouse.up();
    await expect(figure).not.toHaveAttribute('data-before-after-dragging');

    // After release, moving the mouse changes nothing.
    await page.mouse.move(box.x + box.width * 0.6, y);
    await expect(handle).toHaveAttribute('aria-valuenow', '0');
    // The drag does not select text.
    expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('');
  });

  test('moves to a tap with a finger', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Touch devices only.');
    const { stage, handle } = await open(page);
    const box = await stage.boundingBox();
    if (!box) throw new Error('Stage has no box.');
    await page.touchscreen.tap(box.x + box.width * 0.2, box.y + box.height / 2);
    await expect(handle).toHaveAttribute('aria-valuenow', '20');
    await page.touchscreen.tap(box.x + box.width * 0.9, box.y + box.height / 2);
    await expect(handle).toHaveAttribute('aria-valuenow', '90');
  });

  test('follows a finger drag', async ({ page, isMobile, browserName }) => {
    test.skip(!isMobile || browserName !== 'chromium', 'Touch drag needs CDP (Pixel 7).');
    const { stage, handle } = await open(page);
    const box = await stage.boundingBox();
    if (!box) throw new Error('Stage has no box.');
    const y = box.y + box.height / 2;
    const at = (share: number) => [{ x: box.x + box.width * share, y }];

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0.7) });
    for (const share of [0.6, 0.5, 0.4, 0.3]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(share) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(handle).toHaveAttribute('aria-valuenow', '30');
  });

  test('keeps the page inside the viewport', async ({ page }) => {
    await open(page);
    const overflow = await page
      .locator(root)
      .evaluate((element) => element.getBoundingClientRect().right - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('BeforeAfter without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows two labelled columns and no handle', async ({ page }) => {
    await page.goto('/_dev/ui#before-after');
    const figure = page.locator(root);
    await expect(figure).toHaveAttribute('data-before-after-state', 'static');
    await expect(figure.getByRole('slider')).toHaveCount(0);
    await expect(figure.getByRole('img', { name: 'Demo old screen' })).toBeVisible();
    await expect(figure.getByRole('img', { name: 'Demo new screen' })).toBeVisible();
    await expect(figure.getByText('Before', { exact: true })).toBeVisible();
    await expect(figure.getByText('After', { exact: true })).toBeVisible();
  });
});
