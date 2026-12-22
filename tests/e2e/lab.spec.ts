import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/stable';

const ENTRY = '/lab/face-scan-explained';

/** Pixels of the viewer canvas that hold any light. */
async function litPixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-face-scan-canvas]');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || canvas.width === 0) return 0;
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let lit = 0;
    for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 0) lit += 1;
    return lit;
  });
}

// P2.PAGES.09: the Lab listing links the "Face scan explained" experiment, whose page explains the
// face pipeline step by step with a 2D point cloud viewer, and reads in full without JavaScript.
test.describe('lab', () => {
  test('the listing links to the experiment', async ({ page }) => {
    await page.goto('/lab');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Lab');
    const link = main.getByRole('link', { name: 'Face scan explained' });
    await expect(link).toHaveAttribute('href', ENTRY);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${ENTRY}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Face scan explained');
  });

  // The cover is the mobile LCP. If the preload and the <picture> ever disagree, the browser
  // downloads two files and the preload makes the page slower instead of faster.
  test('the listing preloads exactly the cover it shows', async ({ page }) => {
    await page.goto('/lab');
    const preload = page.locator('head link[rel="preload"][as="image"]');
    const source = page.getByRole('main').locator('picture source[type="image/avif"]').first();
    await expect(preload).toHaveCount(1);
    await expect(preload).toHaveAttribute('type', 'image/avif');
    await expect(preload).toHaveAttribute(
      'imagesrcset',
      (await source.getAttribute('srcset')) ?? '',
    );
    await expect(preload).toHaveAttribute('imagesizes', (await source.getAttribute('sizes')) ?? '');
  });

  test('the experiment page has its breadcrumbs and draws the point cloud', async ({ page }) => {
    await page.goto(ENTRY);
    const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(crumbs.getByRole('link', { name: 'Lab' })).toHaveAttribute('href', '/lab');
    await expect(crumbs).toContainText('Face scan explained');

    await page.locator('[data-face-scan]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-face-scan]')).toHaveAttribute('data-face-scan-state', 'ready');
    await expect.poll(() => litPixels(page)).toBeGreaterThan(1000);
    await expect(page.getByRole('img', { name: /three camera circles/ })).toBeVisible();
  });

  test('one step shows at a time and the picker works with the keyboard', async ({ page }) => {
    await page.goto(ENTRY);
    const panels = page.locator('[data-face-scan-panel]');
    await expect(panels.filter({ visible: true })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Scan the head' })).toBeVisible();

    const scan = page.getByRole('radio', { name: /Scan/ });
    await scan.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: /Prepare/ })).toBeChecked();
    await expect(page.getByRole('heading', { name: 'Clean it up in Blender' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Scan the head' })).toBeHidden();
    await expect(panels.filter({ visible: true })).toHaveCount(1);
  });

  test('the sample step draws fewer points on a smaller budget', async ({ page }) => {
    await page.goto(ENTRY);
    await page.locator('[data-face-scan]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-face-scan]')).toHaveAttribute('data-face-scan-state', 'ready');
    await page.getByRole('radio', { name: /Sample/ }).check({ force: true });
    await expect.poll(() => litPixels(page)).toBeGreaterThan(1000);
    const canvas = page.locator('[data-face-scan-canvas]');
    const high = Number(await canvas.getAttribute('data-face-scan-drawn'));
    expect(high).toBeGreaterThan(10_000);
    const before = await canvas.screenshot();

    // Compare the drawn point count, not lit pixels: fewer points are drawn wider and can cover
    // more of the canvas, depending on its size and pixel ratio.
    await page.getByRole('radio', { name: /Low/ }).check({ force: true });
    await expect(page.locator('[data-face-scan-points]')).toHaveText('10,000 points');
    await expect(canvas).toHaveAttribute('data-face-scan-drawn', '10000');
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  });

  test('the turn slider changes the drawing', async ({ page }) => {
    await page.goto(ENTRY);
    await page.locator('[data-face-scan]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-face-scan]')).toHaveAttribute('data-face-scan-state', 'ready');
    const before = await page.locator('[data-face-scan-canvas]').screenshot();
    await page.getByRole('slider', { name: 'Turn the head' }).fill('90');
    await expect(page.getByRole('slider', { name: 'Turn the head' })).toHaveAttribute(
      'aria-valuetext',
      '90 degrees',
    );
    await expect
      .poll(async () => (await page.locator('[data-face-scan-canvas]').screenshot()).equals(before))
      .toBe(false);
  });

  test('never scrolls sideways', async ({ page }) => {
    for (const width of [320, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/lab', ENTRY]) {
        await page.goto(path);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `overflow on ${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  });
});

test.describe('lab without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every step reads as a section and the viewer stays hidden', async ({ page }) => {
    await page.goto(ENTRY);
    await expect(page.locator('[data-face-scan-panel]').filter({ visible: true })).toHaveCount(5);
    for (const title of [
      'Scan the head',
      'Clean it up in Blender',
      'Turn the surface into points',
      'Pack it into a small file',
      'Draw it with light',
    ]) {
      await expect(page.getByRole('heading', { level: 3, name: title })).toBeVisible();
    }
    await expect(page.getByRole('radio', { name: /Scan/ })).toBeHidden();
    await expect(page.locator('[data-face-scan-canvas]')).toBeHidden();
  });
});
