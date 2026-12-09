import { expect, test } from '../fixtures/stable';

// P1.FACE.02, P1.FACE.11: face.bin (the scan since P1.FACE.11) loads through the real loader and is drawn, with the
// budgets a device gets (P1.FACE.03/04). /_dev/face exists in dev and preview builds only
// (src/lib/dev-pages.ts). It draws with a 2D canvas, so the spec needs no WebGL.

test('face.bin loads and draws, and site.ts no longer flags a placeholder', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    // Astro's router warns once that reduced motion turned its transitions off; not this page.
    if (/view transition animations/.test(m.text())) return;
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));

  await page.goto('/_dev/face');
  await expect(page.locator('[data-face="status"]')).toHaveText('ready');
  await expect(page.locator('[data-face="tier"]')).toHaveText('high');
  await expect(page.locator('[data-face="points"]')).toHaveText('35000');
  await expect(page.locator('[data-face="flag"]')).toHaveText('false');

  // Something is actually drawn, and turning the head changes the picture.
  // A blank canvas of the same size encodes to a much shorter PNG than a drawn head.
  const drawn = () =>
    page.locator('canvas.head').evaluate((canvas: HTMLCanvasElement) => {
      const blank = document.createElement('canvas');
      blank.width = canvas.width;
      blank.height = canvas.height;
      return { blank: blank.toDataURL().length, size: canvas.toDataURL().length };
    });
  const front = await drawn();
  expect(front.size).toBeGreaterThan(front.blank * 20);
  await page.locator('[data-face="yaw"]').fill('60');
  expect((await drawn()).size).not.toBe(front.size);

  expect(problems).toEqual([]);
});

test('the loader gives a phone the 12k cap and the low tier 10k points', async ({ page }) => {
  await page.goto('/_dev/face?tier=medium&mobile=1');
  await expect(page.locator('[data-face="points"]')).toHaveText('12000');
  await page.goto('/_dev/face?tier=low');
  await expect(page.locator('[data-face="points"]')).toHaveText('10000');
});

test('no horizontal scroll on narrow and wide screens', async ({ page }) => {
  for (const width of [375, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/_dev/face');
    await expect(page.locator('[data-face="status"]')).toHaveText('ready');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `width ${width}`).toBeLessThanOrEqual(0);
  }
});
