// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16). /_dev/fx exists in dev and preview builds only (src/lib/dev-pages.ts).
import { expect, test, type Page } from '@playwright/test';

// P1.FX.11: scrolling the page speeds up the vortex without a jerk. The dev page shows the scroll
// value, its peak and the largest change between two frames; a hard, fast wheel scroll must raise
// it, settle back to 0 and never change it by more than the tracker's rise rate allows in one
// (clamped) frame. A jump (scrollTo far away) must not register as a scroll at all.

/** SCROLL.MAX_RISE_RATE × MAX_DELTA_S: the largest legal change in one frame. */
const MAX_FRAME_STEP = 4 * 0.05;

/** Wheel input of the fast-scroll check: 24 × 100 px fits in the dev page's 400vh scroll room. */
const WHEEL_STEPS = 24;
const WHEEL_STEP = 100;
const WHEEL_INTERVAL_MS = 20;

async function field(page: Page, name: string): Promise<number> {
  return Number((await page.locator(`[data-fx="${name}"]`).textContent()) ?? Number.NaN);
}

async function open(page: Page): Promise<void> {
  await page.goto('/_dev/fx?scene=vortex&fx=low&panel=on');
  const status = page.locator('[data-fx="status"]');
  await expect(status).not.toHaveText('starting');
  test.skip((await status.textContent()) === 'unsupported', 'No hardware WebGL2 in this browser');
  await expect(status).toHaveText('ready');
  await expect.poll(() => field(page, 'scroll')).toBe(0);
}

test('a fast wheel scroll speeds the vortex up and eases back without a jerk', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Wheel input is a desktop check; touch scrolling runs the same tracker');
  await open(page);

  // Many small wheel steps, not a few big ones: headless browsers do not smooth-scroll, so each
  // step moves scrollY at once. At 60 Hz a 400 px step in one frame is ~33 viewport heights per
  // second, above SCROLL.JUMP_SPEED (25), and the tracker rightly ignores it as a jump. Even two
  // WHEEL_STEP events in one 16 ms frame stay well under that, yet the steady stream (~4 viewport
  // heights per second) still drives the value close to saturation.
  await page.mouse.move(400, 300);
  for (let i = 0; i < WHEEL_STEPS; i += 1) {
    await page.mouse.wheel(0, WHEEL_STEP);
    await page.waitForTimeout(WHEEL_INTERVAL_MS);
  }
  await expect.poll(() => field(page, 'scroll-peak')).toBeGreaterThan(0.3);
  expect(await field(page, 'scroll-peak')).toBeLessThan(1);
  // Once the page rests, the value falls back to exactly 0.
  await expect.poll(() => field(page, 'scroll'), { timeout: 10_000 }).toBe(0);
  expect(await field(page, 'scroll-max-step')).toBeLessThanOrEqual(MAX_FRAME_STEP);
});

test('a jump (scrollTo far away) is not a scroll', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  expect(await field(page, 'scroll-peak')).toBe(0);
});
