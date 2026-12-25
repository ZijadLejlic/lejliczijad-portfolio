import { expect, test } from '@playwright/test';

// The canvas scrolls with the page on touch screens (P1.FACE.16, src/fx/core/page-lock.ts), so what
// is drawn on it cannot lag behind the text. Needs hardware WebGL2, so it skips on CI runners.
test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

test.skip(({ browserName }) => browserName !== 'chromium', 'Emulated touch screen: Chromium only.');

test('the canvas stays on the screen and the page keeps its height', async ({ page }) => {
  await page.goto('/?fx=medium&intro=off');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /running|static|failed/, {
    timeout: 20_000,
  });
  test.skip(
    (await canvas.getAttribute('data-fx-status')) !== 'running',
    'No hardware WebGL2 in this browser',
  );
  await expect(canvas).toHaveAttribute('data-fx-page-lock', 'page');

  const read = () =>
    page.evaluate(() => ({
      // The canvas reaches as far past the top of the screen as past its bottom.
      off: (() => {
        const box = document.querySelector('#fx')?.getBoundingClientRect();
        return box ? box.top + box.bottom - innerHeight : Number.NaN;
      })(),
      above: -(document.querySelector('#fx')?.getBoundingClientRect().top ?? 0) / innerHeight,
      height: document.documentElement.scrollHeight,
      body: document.body.getBoundingClientRect().height,
      y: scrollY,
    }));
  for (const target of [900, 1e6, 0]) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), target);
    await expect.poll(async () => Math.abs((await read()).off)).toBeLessThan(1);
    expect((await read()).above).toBeCloseTo(0.25, 2);
    // A canvas that reaches past the end of the page would make it longer with every frame.
    await page.waitForTimeout(300);
    const { height, body } = await read();
    expect(height).toBeLessThanOrEqual(Math.ceil(body));
  }
});
