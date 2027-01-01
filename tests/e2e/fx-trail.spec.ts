// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test } from '@playwright/test';

import { addTestStyles, brightestPixels, type Clip } from '../fixtures/contrast';

// P5.UP.17: between the services and the process a thin trail runs down the page margin. The canvas
// is read alone, so what counts is where the particles are, not what covers them.

const CASES = [
  { width: 390, height: 844, tier: 'low' },
  { width: 1280, height: 800, tier: 'high' },
  { width: 1920, height: 1080, tier: 'medium' },
] as const;
/** Every quarter of the height on screen has to show a part of the trail. */
const BANDS = 4;
/** A channel (0..255) above this is a particle; the page colour is rgb(5, 5, 7). */
const DARK = 24;
/** The dust at the edge of the trail may touch the box of the content, not its text. */
const INSET = 4;
/** The particles reach the trail in well under this after a jump. */
const SETTLE_MS = 2500;

test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
// Several live WebGL pages at once can stall a local GPU.
test.describe.configure({ mode: 'serial' });
test.use({ reducedMotion: 'no-preference' });

for (const { width, height, tier } of CASES) {
  test(`the trail passes the reading sections in the margin at ${width}px on ${tier}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/?fx=${tier}`);
    const canvas = page.locator('#fx');
    await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
      timeout: 20_000,
    });
    test.skip((await canvas.getAttribute('data-fx-status')) !== 'running', 'No hardware WebGL2');
    await addTestStyles(
      page,
      'body * { visibility: hidden !important; } #fx { visibility: visible !important; }',
    );
    for (const id of ['estimate-teaser-title', 'testimonials-title', 'about-teaser-title']) {
      const content = await page.locator(`#${id}`).evaluate((title) => {
        title.scrollIntoView({ block: 'center', behavior: 'instant' });
        const steps = document.querySelector('[data-process-steps]');
        const section = title.closest('section');
        const container = section?.firstElementChild;
        if (!steps || !section || !container) throw new Error('Missing Home sections');
        const style = getComputedStyle(container);
        const box = container.getBoundingClientRect();
        return {
          left: box.left + parseFloat(style.paddingLeft),
          right: box.right - parseFloat(style.paddingRight),
          // Below the last of these sections the trail turns to the first step of the process.
          bottom: Math.min(section.getBoundingClientRect().bottom, innerHeight),
          columns: steps.getBoundingClientRect().left > innerWidth / 3,
        };
      });
      await page.waitForTimeout(SETTLE_MS);
      const margin = content.columns
        ? { x: content.right, width: width - content.right }
        : { x: 0, width: content.left };
      const bands: Clip[] = Array.from({ length: BANDS }, (_, i) => ({
        ...margin,
        y: (i * content.bottom) / BANDS,
        height: content.bottom / BANDS,
      }));
      const text: Clip = {
        x: content.left + INSET,
        y: 0,
        width: content.right - content.left - 2 * INSET,
        height: content.bottom,
      };
      const pixels = await brightestPixels(page, await page.screenshot(), [...bands, text]);
      const peaks = pixels.map((pixel) => Math.max(...pixel));
      const over = peaks.pop();
      expect(Math.min(...peaks), `${id}: no gap, ${peaks.join(' ')}`).toBeGreaterThan(DARK);
      expect(over, `${id}: over the content`).toBeLessThanOrEqual(DARK);
    }
  });
}
