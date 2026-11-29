// View Transitions (P1.LAY.07). Imports `test` from Playwright directly: the harness keeps its own
// URLs (the stable fixture would add `?fx=off`). /_dev/transitions/* exists in dev and preview
// builds only (src/lib/dev-pages.ts), which is what CI and the local Playwright server build.
import { expect, test, type Page } from '@playwright/test';

// "Gotovo kad": the canvas is not re-initialized on navigation (init counter test).

// Warnings the browser itself prints in this harness, not the site code:
// - Headless Chromium reads the canvas back on the CPU to composite it (here also for the view
//   transition snapshot) and logs the driver stall; a headed browser with a GPU does not.
// - Firefox without a GPU (CI) prints its own warning when the harness probes for a WebGL2 context
//   and gets none; the harness then reports "unsupported" and never touches three.js.
// - WebKit warns that the layout's font preloads go unused on a page that draws little text.
const EXPECTED_WARNINGS = [
  /GPU stall due to ReadPixels/,
  /was preloaded using link preload but not used/,
  /Failed to create WebGL context|WebGL creation failed/,
];
const ROUND_TRIPS = 5;

async function field(page: Page, name: string): Promise<string> {
  return (await page.locator(`[data-vt="${name}"]`).textContent()) ?? '';
}

function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    const type = message.type();
    if (type !== 'error' && type !== 'warning') return;
    if (type === 'warning' && EXPECTED_WARNINGS.some((p) => p.test(message.text()))) return;
    problems.push(`${type}: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
}

test('the persisted canvas and its renderer survive navigation', async ({ page }) => {
  const problems = collectProblems(page);
  await page.goto('/_dev/transitions/one');
  await expect(page.locator('[data-vt="page-loads"]')).toHaveText('1');
  const webgl = (await field(page, 'renderer')) !== 'unsupported';

  // A full reload would wipe this marker; the client router keeps the same document.
  await page.evaluate(() => {
    (window as unknown as { __sameDocument: boolean }).__sameDocument = true;
  });
  const canvas = page.locator('[data-harness-canvas]');
  await canvas.evaluate((el) => {
    el.setAttribute('data-original', '');
  });

  let loads = 1;
  for (let i = 0; i < ROUND_TRIPS; i += 1) {
    for (const target of ['two', 'one']) {
      await page.locator('[data-vt-link="hover"]').click();
      loads += 1;
      await expect(page).toHaveURL(new RegExp(`/_dev/transitions/${target}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        `View transitions: ${target === 'one' ? 'One' : 'Two'}`,
      );
      await expect(page.locator('[data-vt="page-loads"]')).toHaveText(String(loads));
    }
  }

  // History navigation goes through the router too.
  await page.goBack();
  loads += 1;
  await expect(page).toHaveURL(/\/_dev\/transitions\/two$/);
  await expect(page.locator('[data-vt="page-loads"]')).toHaveText(String(loads));

  expect(await page.evaluate(() => '__sameDocument' in window)).toBe(true);
  await expect(page.locator('[data-harness-canvas]')).toHaveCount(1);
  await expect(canvas).toHaveAttribute('data-original', '');
  expect(await field(page, 'canvas-id')).toBe('1');
  expect(await field(page, 'inits')).toBe(webgl ? '1' : '0');
  if (webgl) expect(await field(page, 'renderer')).toBe('ready');
  expect(problems).toEqual([]);
});

test('internal links prefetch on hover and in the viewport', async ({ page, isMobile }) => {
  const viewport = page.waitForRequest((request) => request.url().endsWith('/_dev/ui'));
  await page.goto('/_dev/transitions/one');
  // `viewport` links prefetch once they have been visible for a moment, without any input.
  await viewport;

  test.skip(isMobile, 'Hover prefetch needs a mouse');
  const hover = page.waitForRequest((request) => request.url().endsWith('/_dev/transitions/two'));
  await page.locator('[data-vt-link="hover"]').hover();
  await hover;
});
