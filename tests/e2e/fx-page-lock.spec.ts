import { expect, test, type Page } from '@playwright/test';

// The canvas scrolls with the page on touch screens (P1.FACE.16, src/fx/core/page-lock.ts), so what
// is drawn on it cannot lag behind the text. `?fx=medium` also starts on CI's software WebGL, but far
// too slowly to fly through the page, so those tests run only locally.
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

/** Collects every layout shift of the canvas, also those Chrome leaves out of CLS after an input. */
async function recordCanvasShifts(page: Page): Promise<() => Promise<number[]>> {
  await page.addInitScript(() => {
    const w = window as unknown as { __canvasShifts: number[] };
    w.__canvasShifts = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          value: number;
          sources: { node: Node | null }[];
        };
        if (shift.sources.some(({ node }) => node instanceof Element && node.id === 'fx')) {
          w.__canvasShifts.push(shift.value);
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  return () =>
    page.evaluate(() => (window as unknown as { __canvasShifts: number[] }).__canvasShifts);
}

// Runs without WebGL, so CI sees it too (P3.PERF.11: taking the box at the start was a CLS of 0.25).
test('the canvas has the box of the page lock before the FX starts', async ({ page }) => {
  const shifts = await recordCanvasShifts(page);
  await page.goto('/?fx=off');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', 'static');

  const readBox = () =>
    canvas.evaluate((el) => {
      const { top, height } = el.getBoundingClientRect();
      return { top, height };
    });
  // Back to the state before the FX starts: a static canvas is hidden, and hidden boxes never shift.
  await canvas.evaluate((el) => el.removeAttribute('data-fx-status'));
  await page.waitForTimeout(100);
  const before = await readBox();
  await canvas.evaluate((el) => el.setAttribute('data-fx-page-lock', 'page'));
  await page.waitForTimeout(100);
  expect(await readBox()).toEqual(before);
  expect(before.top).toBeLessThan(0);
  expect(await shifts()).toEqual([]);
});

for (const start of [0, 1200]) {
  test(`starting the FX and flying to the projects shifts nothing, from ${start} px`, async ({
    page,
  }) => {
    test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const shifts = await recordCanvasShifts(page);
    await page.addInitScript((top) => {
      addEventListener('DOMContentLoaded', () => scrollTo({ top, behavior: 'instant' }));
    }, start);
    await page.goto('/?fx=medium&intro=off');
    const canvas = page.locator('#fx');
    await expect(canvas).toHaveAttribute('data-fx-status', /running|static|failed/, {
      timeout: 20_000,
    });
    test.skip(
      (await canvas.getAttribute('data-fx-status')) !== 'running',
      'No hardware WebGL2 in this browser',
    );

    // There and back through the flight, where the canvas changes between page and screen.
    const modes = await page.evaluate(async () => {
      const seen = new Set<string | undefined>();
      for (const [from, to] of [
        [0, 1600],
        [1600, 0],
      ] as const) {
        for (let step = 0; step <= 80; step += 1) {
          scrollTo({ top: from + ((to - from) * step) / 80, behavior: 'instant' });
          await new Promise(requestAnimationFrame);
          seen.add(document.querySelector<HTMLElement>('#fx')?.dataset.fxPageLock);
        }
      }
      return [...seen].sort();
    });
    expect(modes).toEqual(['page', 'screen']);
    expect(await shifts()).toEqual([]);
  });
}
