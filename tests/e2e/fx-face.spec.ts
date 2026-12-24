// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16). /_dev/fx exists in dev and preview builds only (src/lib/dev-pages.ts).
import { expect, test, type Page } from '@playwright/test';

// P1.FACE.05: the face point shader compiles and draws the head from face.bin in every browser
// without a GL error, at the tier's point count, survives a context loss, and starts nothing at
// `?fx=off`. Headless browsers render WebGL on the CPU, so this checks that it draws, not how it
// looks or how fast; the look is reviewed on screenshots from a headed browser (see the PR).

// Warnings the browser itself prints in this harness, not the site code (see fx-vortex.spec.ts).
const EXPECTED_WARNINGS = [
  /WebGL context was lost\./,
  /GPU stall due to ReadPixels/,
  /was preloaded using link preload but not used/,
];

function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    const expected =
      message.type() === 'warning' &&
      EXPECTED_WARNINGS.some((pattern) => pattern.test(message.text()));
    if (!expected && (message.type() === 'error' || message.type() === 'warning')) {
      problems.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
}

/** Share of canvas pixels that are not background, read back from the WebGL drawing buffer. */
async function litShare(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector<HTMLCanvasElement>('#fx');
          const gl = canvas?.getContext('webgl2');
          if (!canvas || !gl) return resolve(0);
          const { width, height } = gl.canvas;
          const pixels = new Uint8Array(width * height * 4);
          gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          let lit = 0;
          for (let i = 0; i < pixels.length; i += 4) if ((pixels[i] ?? 0) > 24) lit += 1;
          resolve(lit / (width * height));
        });
      }),
  );
}

test('face points draw without GL errors and survive a context loss', async ({ page }) => {
  const problems = collectProblems(page);

  await page.goto('/_dev/fx?scene=face&fx=low');
  const status = page.locator('[data-fx="status"]');
  await expect(status).not.toHaveText('starting');
  test.skip((await status.textContent()) === 'unsupported', 'No hardware WebGL2 in this browser');

  await expect(status).toHaveText('ready');
  await expect(page.locator('[data-fx="face"]')).toHaveText('10000 points (low)');
  await expect(page.locator('[data-fx="gl-error"]')).toHaveText('none');
  // The head covers a visible part of the screen (it is drawn, not just loaded).
  await expect.poll(() => litShare(page)).toBeGreaterThan(0.01);

  await page.getByRole('button', { name: 'Lose context' }).click();
  await expect(status).toHaveText('lost');
  await page.getByRole('button', { name: 'Restore context' }).click();
  await expect(status).toHaveText('ready');
  await expect.poll(() => litShare(page)).toBeGreaterThan(0.01);
  await expect(page.locator('[data-fx="gl-error"]')).toHaveText('none');

  expect(problems).toEqual([]);
});

test('a phone on the medium tier draws every face point', async ({ page }) => {
  await page.goto('/_dev/fx?scene=face&fx=medium&mobile=1');
  const status = page.locator('[data-fx="status"]');
  await expect(status).not.toHaveText('starting');
  test.skip((await status.textContent()) === 'unsupported', 'No hardware WebGL2 in this browser');
  await expect(page.locator('[data-fx="face"]')).toHaveText('35000 points (medium)');
});

test('the face scene starts nothing at ?fx=off', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as Window & { __contexts?: number };
    w.__contexts = 0;
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof original>
    ) {
      w.__contexts = (w.__contexts ?? 0) + 1;
      return original.apply(this, args);
    } as typeof original;
  });
  const problems = collectProblems(page);
  await page.goto('/_dev/fx?scene=face&fx=off');
  await expect(page.locator('[data-fx="status"]')).toHaveText('static');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as Window & { __contexts?: number }).__contexts)).toBe(
    0,
  );
  expect(await page.locator('[data-fx="face"]').textContent()).toBe('–');
  expect(problems).toEqual([]);
});
