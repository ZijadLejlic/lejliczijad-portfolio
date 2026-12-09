// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

// P1.FACE.08: points around the mouse scatter while it moves over the hero head, a resting mouse
// keeps a small hole, and the points spring back when the mouse leaves; at 60 FPS on the high tier.
// Read from the debug panel (`?fx=debug`, P1.FX.19). Needs hardware WebGL, so it is skipped in CI;
// the look is judged by eye in a headed browser (PR).

// The config emulates reduced motion, which keeps FX static; the scatter needs the live vortex.
test.use({ reducedMotion: 'no-preference' });
// Headed windows running side by side steal focus (a window blur resets the pointer).
test.describe.configure({ mode: 'serial' });

const row = (id: string): string => `[data-fx-debug] [data-fx-debug-row="${id}"]`;

async function read(page: Page, id: string): Promise<number> {
  return Number((await page.locator(row(id)).first().textContent()) ?? 'NaN');
}

async function open(page: Page): Promise<{ x: number; y: number }> {
  test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?fx=debug');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 15_000,
  });
  test.skip(
    (await canvas.getAttribute('data-fx-status')) !== 'running',
    'No hardware WebGL2 in this browser',
  );
  const anchor = page.locator('[data-fx-face]');
  await expect(anchor).toHaveAttribute('data-fx-face', 'drawn', { timeout: 15_000 });
  const box = await anchor.boundingBox();
  if (!box) throw new Error('No face anchor');
  // Inside the viewport, on the face (the anchor is cut by the right edge on a desktop).
  return { x: Math.min(box.x + box.width * 0.4, 1200), y: box.y + box.height * 0.4 };
}

/** Sweeps a synthetic mouse around (x, y) for `ms`, one event per frame. */
async function sweep(page: Page, x: number, y: number, ms: number): Promise<void> {
  await page.evaluate(
    ([cx, cy, duration]) =>
      new Promise<void>((resolve) => {
        const start = performance.now();
        const tick = (): void => {
          const t = (performance.now() - start) / 1000;
          document.body.dispatchEvent(
            new PointerEvent('pointermove', {
              pointerType: 'mouse',
              clientX: Number(cx) + 90 * Math.sin(t * 5),
              clientY: Number(cy) + 30 * Math.sin(t * 3),
              bubbles: true,
            }),
          );
          if (performance.now() - start < Number(duration)) requestAnimationFrame(tick);
          else resolve();
        };
        tick();
      }),
    [x, y, ms],
  );
}

async function leave(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.body.dispatchEvent(
      new PointerEvent('pointerout', { pointerType: 'mouse', relatedTarget: null, bubbles: true }),
    );
  });
}

test('a moving mouse scatters the points, at 60 FPS on the high tier', async ({ page }) => {
  const face = await open(page);
  expect(await read(page, 'face-scatter')).toBe(0);
  // The panel refreshes every 250 ms, so the first frames with the head may not be shown yet.
  await expect.poll(() => read(page, 'face-scatter-radius')).toBeGreaterThan(50);
  await sweep(page, face.x, face.y, 2500);
  expect(await read(page, 'face-scatter')).toBeGreaterThan(0.4);
  // The panel's FPS is a 2 s average, so it covers the sweep. `?fx=debug` keeps the automatic
  // tier; the budget is for the high tier.
  const tier = await page.locator(row('tier')).first().textContent();
  if (tier === 'high') expect(await read(page, 'fps')).toBeGreaterThanOrEqual(55);
});

test('the points spring back when the mouse rests and when it leaves', async ({ page }) => {
  const face = await open(page);
  await sweep(page, face.x, face.y, 1500);
  // At rest the hole shrinks to the idle amount (0.3).
  await expect.poll(() => read(page, 'face-scatter'), { timeout: 5000 }).toBeLessThan(0.35);
  await leave(page);
  await expect.poll(() => read(page, 'face-scatter'), { timeout: 5000 }).toBe(0);
});

test('a touch never scatters the points', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    document.body.dispatchEvent(
      new PointerEvent('pointermove', {
        pointerType: 'touch',
        clientX: 1000,
        clientY: 300,
        bubbles: true,
      }),
    );
  });
  await page.waitForTimeout(500);
  expect(await read(page, 'face-scatter')).toBe(0);
});
