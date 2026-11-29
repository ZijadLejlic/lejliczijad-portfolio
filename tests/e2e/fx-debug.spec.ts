// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16). /_dev/fx exists in dev and preview builds only (src/lib/dev-pages.ts).
import { expect, test, type Page } from '@playwright/test';

// P1.FX.19 "Gotovo kad": the panel shows FPS, tier, particle count and parameters with `?fx=debug`,
// and its chunk is not requested without it.

const PANEL = '[data-fx-debug]';
const row = (id: string): string => `[data-fx-debug-row="${id}"]`;

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`/_dev/fx?${query}`);
  const status = page.locator('[data-fx="status"]');
  await expect(status).not.toHaveText('starting');
  test.skip((await status.textContent()) === 'unsupported', 'No WebGL2 in this browser');
  await expect(page.locator('[data-fx="loop"]')).toHaveText('running');
}

test('?fx=debug shows FPS, tier, particle count and parameters', async ({ page }) => {
  await open(page, 'scene=vortex&fx=debug&panel=off');
  const panel = page.locator(PANEL);
  await expect(panel).toBeVisible();

  await expect(panel.locator(row('tier'))).toHaveText(/^(high|medium|low)$/);
  await expect(panel.locator(row('adaptive'))).toHaveText('on');
  await expect(panel.locator(row('state'))).toHaveText('idle');
  await expect(panel.locator(row('uSpeed'))).toHaveText('1.000');
  await expect(panel.locator(row('building'))).toHaveText('no');
  // 131,072 at high; fewer if the page already adapted down on a slow machine.
  await expect(panel.locator(row('particles'))).toHaveText(/^[\d,]{5,}$/);
  await expect(panel.locator(row('fps'))).toHaveText(/^\d+\.\d$/, { timeout: 5000 });
  await expect(async () => {
    const frames = Number((await panel.locator(row('frames')).textContent())?.replace(/,/g, ''));
    expect(frames).toBeGreaterThan(10);
  }).toPass();
});

test('the panel can be collapsed and expanded with the keyboard', async ({ page }) => {
  await open(page, 'scene=vortex&fx=debug&panel=off');
  const toggle = page.locator(`${PANEL} button`);
  const body = page.locator(`${PANEL} .fx-debug__body`);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');

  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(body).toBeHidden();
  await expect(toggle).toBeFocused();

  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(body).toBeVisible();
});

test('the panel stays inside the viewport and adds no horizontal scroll', async ({ page }) => {
  await open(page, 'scene=vortex&fx=debug&panel=off');
  const box = await page.locator(PANEL).boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (!box || !viewport) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('without ?fx=debug the panel is not mounted and its chunk is not requested', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await open(page, 'scene=vortex&fx=low&panel=off');
  // Let the page run a moment, so a late dynamic import would show up.
  await page.waitForTimeout(1000);
  await expect(page.locator(PANEL)).toHaveCount(0);
  expect(requests.filter((path) => /panel/.test(path))).toEqual([]);
});

test('with ?fx=debug the panel chunk is requested', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await open(page, 'scene=vortex&fx=debug&panel=off');
  await expect(page.locator(PANEL)).toBeVisible();
  expect(requests.some((path) => /panel/.test(path))).toBe(true);
});
