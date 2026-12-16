// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

// P1.FX.04: the FX chunk (three.js) loads only after `load` and idle, never for `?fx=off` or
// reduced motion, and the live vortex survives navigation. The "not in the initial bundle" half is
// scripts/checks/initial-js.ts (`pnpm check:bundle`), which reads the build output.

// Warnings the browser itself prints for headless WebGL, not the site code (see fx-renderer.spec.ts).
// Firefox without a GPU on CI logs the first when the capability probe cannot get a WebGL context;
// the site then falls back to the poster, which is what the tests assert.
// The third is Astro's view transitions runtime under `pnpm dev` with reduced motion; the minified
// production build does not print it.
const EXPECTED_WARNINGS = [
  /GPU stall due to ReadPixels/,
  /Failed to create WebGL context/,
  /all view transition animations, including fallback animation, are disabled/,
];

function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    const type = message.type();
    const expected =
      type === 'warning' && EXPECTED_WARNINGS.some((pattern) => pattern.test(message.text()));
    if (!expected && (type === 'error' || type === 'warning')) {
      problems.push(`${type}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
}

/** Collects every script the page downloads that contains three.js. */
function collectThree(page: Page): string[] {
  const urls: string[] = [];
  page.on('response', async (response) => {
    // Compare the path only: Vite dev serves dependencies as `three.js?v=<hash>`.
    if (!new URL(response.url()).pathname.endsWith('.js')) return;
    const body = await response.text().catch(() => '');
    if (body.includes('__THREE__')) urls.push(response.url());
  });
  return urls;
}

const canvas = (page: Page) => page.locator('#fx');
const poster = (page: Page) => page.locator('[data-fx-poster]');

/** When the dynamic import started, relative to the end of the load event (ms; null: never). */
function importAfterLoad(page: Page): Promise<number | null> {
  return page.evaluate(() => {
    const mark = performance.getEntriesByName('fx:import')[0];
    const [navigation] = performance.getEntriesByType(
      'navigation',
    ) as PerformanceNavigationTiming[];
    if (!mark || !navigation) return null;
    return mark.startTime - navigation.loadEventEnd;
  });
}

test.describe('without FX', () => {
  for (const [name, path, reducedMotion] of [
    ['?fx=off', '/?fx=off', 'no-preference'],
    ['reduced motion', '/', 'reduce'],
  ] as const) {
    test(`${name} keeps the poster and never downloads three.js`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      const problems = collectProblems(page);
      const three = collectThree(page);

      await page.goto(path);
      await expect(canvas(page)).toHaveAttribute('data-fx-status', 'static');
      await expect(poster(page)).toHaveAttribute('data-state', 'visible');
      // The canvas is hidden once FX settles on static, so nothing can cover the poster.
      await expect(canvas(page)).toHaveCSS('visibility', 'hidden');
      // Give a late import every chance to show up before asserting that there was none.
      await page.waitForTimeout(500);

      expect(await importAfterLoad(page)).toBeNull();
      expect(three).toEqual([]);
      expect(problems).toEqual([]);
    });
  }
});

test.describe('with FX', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the FX chunk loads only after the load event', async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto('/');

    // Headless browsers usually render WebGL on the CPU; the boot probe then settles on static
    // without importing anything (next test). Only a real GPU gets past it.
    await expect(canvas(page)).toHaveAttribute('data-fx-status', /^(running|static)$/);
    const delay = await importAfterLoad(page);
    if ((await canvas(page).getAttribute('data-fx-status')) === 'running') {
      expect(delay).not.toBeNull();
      expect(delay).toBeGreaterThanOrEqual(0);
    }
    expect(problems).toEqual([]);
  });

  test('a software WebGL2 rasterizer keeps the poster and never downloads three.js', async ({
    page,
  }) => {
    // Stands in for SwiftShader: the probe asks for failIfMajorPerformanceCaveat and gets null.
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
        if (type === 'webgl2') return null;
        // eslint-disable-next-line prefer-rest-params
        return original.apply(this, arguments as unknown as Parameters<typeof original>);
      } as typeof original;
    });
    const problems = collectProblems(page);
    const three = collectThree(page);

    await page.goto('/');
    await expect(canvas(page)).toHaveAttribute('data-fx-status', 'static');
    await expect(poster(page)).toHaveAttribute('data-state', 'visible');
    await page.waitForTimeout(500);

    expect(await importAfterLoad(page)).toBeNull();
    expect(three).toEqual([]);
    expect(problems).toEqual([]);
  });

  test('a forced tier draws the vortex, hides the poster and survives navigation', async ({
    page,
  }) => {
    const problems = collectProblems(page);
    const three = collectThree(page);

    await page.goto('/_dev/lifecycle/one?fx=low');
    const status = canvas(page);
    // Without WebGL2 (Firefox on CI) a forced tier still ends as static or failed.
    await expect(status).toHaveAttribute('data-fx-status', /^(running|failed|static)$/);
    test.skip(
      (await status.getAttribute('data-fx-status')) !== 'running',
      'No hardware WebGL2 in this browser',
    );

    await expect(poster(page)).toHaveAttribute('data-state', 'hidden');
    expect(await importAfterLoad(page)).toBeGreaterThanOrEqual(0);
    await expect.poll(() => three.length).toBeGreaterThan(0);
    const downloads = three.length;

    // Tag the canvas element: after a client-side navigation it must be the same node.
    await page.evaluate(() => {
      (document.querySelector('#fx') as HTMLCanvasElement & { fxTag?: string }).fxTag = 'kept';
    });
    await page.locator('[data-lc-link]').click();
    await expect(page).toHaveURL(/\/_dev\/lifecycle\/two$/);

    await expect(status).toHaveAttribute('data-fx-status', 'running');
    await expect(poster(page)).toHaveAttribute('data-state', 'hidden');
    const kept = await page.evaluate(
      () => (document.querySelector('#fx') as HTMLCanvasElement & { fxTag?: string }).fxTag,
    );
    expect(kept).toBe('kept');
    // One import per document: the navigation did not load or start FX again.
    expect(await page.evaluate(() => performance.getEntriesByName('fx:import').length)).toBe(1);
    expect(three.length).toBe(downloads);
    expect(problems).toEqual([]);
  });
});
