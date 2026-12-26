import { expect, test } from '../fixtures/stable';

// FxCanvas (P1.FX.02). "Gotovo kad": the canvas is under the content and does not catch clicks.
// Runs on /_dev/ui (dev and preview builds only, src/lib/dev-pages.ts), which has real buttons and
// text over empty space. The canvas is drawn with a 2D context here, so the test needs no WebGL.

const WIDTHS = [375, 768, 1280, 1920];

test('the site canvas is fixed behind the content, decorative and click-through', async ({
  page,
}) => {
  await page.goto('/_dev/ui');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  await expect(canvas).toHaveAttribute('data-astro-transition-persist', 'fx-canvas');

  const style = await canvas.evaluate((el) => {
    const s = getComputedStyle(el);
    return { position: s.position, zIndex: s.zIndex, pointerEvents: s.pointerEvents };
  });
  expect(style).toEqual({ position: 'fixed', zIndex: '-1', pointerEvents: 'none' });

  // The canvas never comes first under the pointer: a click on a button reaches the button. The
  // button is plain in-flow content added to <main>, so no gallery behavior gets in the way.
  await page.evaluate(() => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = 'Probe';
    el.dataset.probe = '';
    document.querySelector('main')?.prepend(el);
  });
  const button = page.locator('[data-probe]');
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  if (!box) throw new Error('Probe button has no box');
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const stack = await page.evaluate(
    ([x, y]) => document.elementsFromPoint(x ?? 0, y ?? 0).map((el) => el.id || el.tagName),
    [cx, cy],
  );
  expect(stack[0]).not.toBe('fx');
  const order = { button: stack.indexOf('BUTTON'), canvas: stack.indexOf('fx') };
  expect(order.button).toBeGreaterThanOrEqual(0);
  // pointer-events: none keeps the canvas out of hit testing altogether.
  expect(order.canvas).toBe(-1);

  await button.evaluate((el) => {
    el.addEventListener('click', () => el.setAttribute('data-clicked', ''), { once: true });
  });
  await page.mouse.click(cx, cy);
  await expect(button).toHaveAttribute('data-clicked', '');
});

test('the canvas shows through the page background', async ({ page }) => {
  await page.goto('/_dev/ui');
  // A body background would cover a canvas at a negative z-index.
  const bodyBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBackground).toBe('rgba(0, 0, 0, 0)');

  // The boot marks the canvas static a moment after load (Safari: 200 ms later); wait for it, or
  // it can hide the canvas again after the override below.
  await expect(page.locator('#fx')).toHaveAttribute('data-fx-status', 'static');
  const before = await page.screenshot();
  await page.locator('#fx').evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    // `?fx=off` marks the canvas static, which hides it (P1.FX.04); act as a live FX canvas.
    canvas.setAttribute('data-fx-status', 'running');
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No 2D context');
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 4, 4);
  });
  // WebKit can composite the canvas a few frames late, so wait for the change instead of taking
  // one screenshot right away.
  await expect.poll(async () => (await page.screenshot()).equals(before)).toBe(false);
});

test('the canvas covers the viewport without horizontal overflow', async ({ page }) => {
  await page.goto('/_dev/ui');
  const height = page.viewportSize()?.height ?? 800;
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      const rect = document.querySelector('#fx')?.getBoundingClientRect();
      return {
        left: rect?.left,
        top: rect?.top,
        width: rect?.width,
        height: rect?.height,
        viewport: document.documentElement.clientWidth,
        innerHeight,
        // Touch screens: a quarter of a screen more, above and below (FxCanvas.astro).
        margin: matchMedia('(pointer: coarse)').matches ? (rect?.height ?? 0) / 6 : 0,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(result.left).toBe(0);
    expect(result.top).toBeCloseTo(-result.margin, 0);
    expect(result.width).toBe(result.viewport);
    expect((result.height ?? 0) - 2 * result.margin).toBeGreaterThanOrEqual(result.innerHeight - 1);
    expect(result.overflow).toBeLessThanOrEqual(0);
  }
});
