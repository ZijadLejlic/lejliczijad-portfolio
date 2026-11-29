import { expect, test } from '../fixtures/stable';

// Picture (P1.DS.23): real AVIF/WebP delivery, the skeleton placeholder, and no overflow.
test.describe('Picture', () => {
  test('serves a modern format, keeps the aspect ratio and loads the image', async ({ page }) => {
    await page.goto('/_dev/ui#picture');
    const demo = page.locator('[data-demo="picture"]');
    const image = demo.locator('img.picture').first();
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveAttribute('loading', 'lazy');
    await expect(image).toHaveAttribute('width', /\d+/);
    await expect(image).toHaveAttribute('height', /\d+/);
    await expect
      .poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);

    const sources = await demo
      .locator('picture')
      .first()
      .locator('source')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('type')));
    expect(sources).toEqual(['image/avif', 'image/webp']);
  });

  test('shows the surface block behind the image and exposes a decorative image as empty', async ({
    page,
  }) => {
    await page.goto('/_dev/ui#picture');
    const demo = page.locator('[data-demo="picture"]');
    const background = await demo
      .locator('img.picture')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(background).not.toBe('rgba(0, 0, 0, 0)');

    const decorative = demo.locator('img.picture').nth(1);
    expect(await decorative.getAttribute('alt')).toBe('');
    // Decorative images are removed from the accessibility tree.
    await expect(demo.getByRole('img', { name: /Dashboard demo screen/ })).toHaveCount(1);
  });

  test('never overflows the viewport on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/_dev/ui#picture');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
