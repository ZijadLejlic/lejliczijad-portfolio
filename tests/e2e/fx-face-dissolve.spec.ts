// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

// P1.FACE.09: scrolling the hero away flies the head's points back into the vortex, and scrolling
// up brings them home; at 60 FPS on the high tier. Read from the debug panel (`?fx=debug`,
// P1.FX.19). Needs hardware WebGL, so it is skipped in CI; the look is judged by eye in a headed
// browser (PR).

// The config emulates reduced motion, which keeps FX static; the dissolve needs the live vortex.
test.use({ reducedMotion: 'no-preference' });
test.describe.configure({ mode: 'serial' });

const row = (id: string): string => `[data-fx-debug] [data-fx-debug-row="${id}"]`;

async function read(page: Page, id: string): Promise<number> {
  return Number((await page.locator(row(id)).first().textContent()) ?? 'NaN');
}

async function open(page: Page): Promise<number> {
  test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?fx=debug&intro=off');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 15_000,
  });
  test.skip(
    (await canvas.getAttribute('data-fx-status')) !== 'running',
    'No hardware WebGL2 in this browser',
  );
  await expect(page.locator('[data-fx-face]')).toHaveAttribute('data-fx-face', 'drawn', {
    timeout: 15_000,
  });
  const height = await page
    .locator('.hero')
    .evaluate((hero) => hero.getBoundingClientRect().height);
  return height;
}

/** Scrolls by `pixels` in wheel-sized notches, one per frame, like a mouse wheel. */
async function wheel(page: Page, pixels: number): Promise<void> {
  const notch = 100 * Math.sign(pixels);
  for (let done = 0; Math.abs(done) < Math.abs(pixels); done += notch) {
    await page.mouse.wheel(0, notch);
    await page.waitForTimeout(16);
  }
}

test('the head is whole at the top of the page', async ({ page }) => {
  await open(page);
  await expect.poll(() => read(page, 'face-dissolve')).toBe(0);
});

test('scrolling the hero away dissolves the head, scrolling back re-forms it', async ({ page }) => {
  const heroHeight = await open(page);
  await page.mouse.move(640, 400);
  // Half way through the dissolve range: part of the head is in flight.
  await wheel(page, heroHeight * 0.3);
  await expect.poll(() => read(page, 'face-dissolve'), { timeout: 3000 }).toBeGreaterThan(0.2);
  expect(await read(page, 'face-dissolve')).toBeLessThan(1);
  // Past the end of the range (60 % of the hero): every point is back in the vortex.
  await wheel(page, heroHeight * 0.5);
  await expect.poll(() => read(page, 'face-dissolve'), { timeout: 3000 }).toBe(1);
  // Back to the top: the head re-forms completely.
  await wheel(page, -heroHeight * 1.2);
  await expect.poll(() => read(page, 'face-dissolve'), { timeout: 3000 }).toBe(0);
  await expect(page.locator('[data-fx-face]')).toHaveAttribute('data-fx-face', 'drawn');
});

test('keeps 60 FPS on the high tier while the head dissolves and re-forms', async ({ page }) => {
  const heroHeight = await open(page);
  await page.mouse.move(640, 400);
  for (let i = 0; i < 2; i += 1) {
    await wheel(page, heroHeight * 0.7);
    await wheel(page, -heroHeight * 0.7);
  }
  const tier = await page.locator(row('tier')).first().textContent();
  if (tier === 'high') expect(await read(page, 'fps')).toBeGreaterThanOrEqual(55);
});

test('a page loaded below the hero shows no head, and the head forms on the way up', async ({
  page,
}) => {
  const heroHeight = await open(page);
  await page.evaluate((y) => window.scrollTo(0, y), heroHeight);
  await page.reload();
  await expect(page.locator('#fx')).toHaveAttribute('data-fx-status', 'running', {
    timeout: 15_000,
  });
  await page.evaluate((y) => window.scrollTo(0, y), heroHeight);
  await expect.poll(() => read(page, 'face-dissolve'), { timeout: 5000 }).toBe(1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => read(page, 'face-dissolve'), { timeout: 5000 }).toBe(0);
});
