// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

// P1.FACE.12: on tablet and desktop the vortex disk moves onto the hero head, so the head sits in
// the eye of the vortex; as the head dissolves on scroll the disk glides back to its own pose, and
// it returns on the way up. Since P1.FACE.13 the phone does the same, and the whole vortex also
// recedes while the head leads, then comes back as the head dissolves; tablet and desktop keep the
// vortex at full strength. Read from the debug panel (`?fx=debug`, P1.FX.19, rows "Vortex eye" and
// "Vortex quiet"). Needs hardware WebGL, so it is skipped in CI; the
// look is judged by eye in a headed browser (PR).

// The config emulates reduced motion, which keeps FX static; the glide needs the live vortex.
test.use({ reducedMotion: 'no-preference' });
test.describe.configure({ mode: 'serial' });

const row = (id: string): string => `[data-fx-debug] [data-fx-debug-row="${id}"]`;

async function read(page: Page, id: string): Promise<number> {
  return Number((await page.locator(row(id)).first().textContent()) ?? 'NaN');
}

async function open(page: Page, width: number, height: number): Promise<number> {
  test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
  await page.setViewportSize({ width, height });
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
  return page.locator('.hero').evaluate((hero) => hero.getBoundingClientRect().height);
}

/** Scrolls by `pixels` in wheel-sized notches, one per frame, like a mouse wheel. */
async function wheel(page: Page, pixels: number): Promise<void> {
  const notch = 100 * Math.sign(pixels);
  for (let done = 0; Math.abs(done) < Math.abs(pixels); done += notch) {
    await page.mouse.wheel(0, notch);
    await page.waitForTimeout(16);
  }
}

/** `--fx-face-vortex-quiet` in the hero CSS (P1.FACE.13): 0.45 on the phone, 0 from 768 px up. */
const PHONE_QUIET = 0.45;

for (const [width, height] of [
  [360, 800],
  [375, 812],
  [414, 896],
  [768, 1024],
  [1280, 800],
  [1920, 1080],
] as const) {
  test(`${width} px: the head sits in the eye, and the disk lets go and returns on scroll`, async ({
    page,
  }) => {
    const heroHeight = await open(page, width, height);
    // Away from the debug panel (bottom left), which scrolls under the wheel itself.
    await page.mouse.move(width * 0.75, height * 0.2);
    const quiet = width < 768 ? PHONE_QUIET : 0;
    // The disk glides onto the head after it is drawn; on the phone the vortex also recedes.
    await expect.poll(() => read(page, 'face-vortex'), { timeout: 4000 }).toBe(1);
    await expect.poll(() => read(page, 'face-vortex-quiet'), { timeout: 4000 }).toBe(quiet);
    // Half way through the dissolve the disk is half way home.
    await wheel(page, heroHeight * 0.3);
    await expect.poll(() => read(page, 'face-vortex'), { timeout: 3000 }).toBeLessThan(0.9);
    // Past the dissolve range it is in its own pose.
    await wheel(page, heroHeight * 0.5);
    await expect.poll(() => read(page, 'face-vortex'), { timeout: 3000 }).toBe(0);
    // …and the vortex is back at full strength.
    expect(await read(page, 'face-vortex-quiet')).toBe(0);
    // Back to the top: around the head again.
    await wheel(page, -heroHeight * 1.2);
    await expect.poll(() => read(page, 'face-vortex'), { timeout: 3000 }).toBe(1);
    await expect.poll(() => read(page, 'face-vortex-quiet'), { timeout: 3000 }).toBe(quiet);
  });
}

test('keeps ≥ 55 FPS on the high tier while the disk glides with the scroll', async ({ page }) => {
  const heroHeight = await open(page, 1280, 800);
  await page.mouse.move(960, 160);
  for (let i = 0; i < 2; i += 1) {
    await wheel(page, heroHeight * 0.7);
    await wheel(page, -heroHeight * 0.7);
  }
  const tier = await page.locator(row('tier')).first().textContent();
  if (tier === 'high') expect(await read(page, 'fps')).toBeGreaterThanOrEqual(55);
});
