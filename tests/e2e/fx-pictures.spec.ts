import { expect, test, type Page } from '@playwright/test';

import { withFxOff } from '../fixtures/fx-off';

// The project pictures from particles (P1.FX.25). The first group switches the canvas pictures on by
// hand, so the page side runs in every browser in CI; the second needs a real GPU and runs locally.

const PREVIEW = '[data-orbit="work"]';
const ROWS = '[data-selected-work] a';

const active = (page: Page): Promise<number> =>
  page.locator(ROWS).evaluateAll((rows) => rows.findIndex((r) => r.hasAttribute('data-active')));

/** Scrolls until the middle of the work block is `share` of the viewport height from its top. */
const scrollBlock = (page: Page, share: number): Promise<void> =>
  page.locator(PREVIEW).evaluate((preview, line) => {
    const box = preview.getBoundingClientRect();
    if (!box) return;
    const top = box.top + box.height / 2 - line * window.innerHeight;
    window.scrollBy({ top, behavior: 'instant' });
  }, share);

test.describe('project selection', () => {
  test.use({ reducedMotion: 'no-preference' });

  async function open(page: Page, picture: 'webgl' | ''): Promise<number> {
    await page.goto(withFxOff('/'));
    // The page script runs with the reveals; the last row is only selectable after it.
    await expect(page.locator('[data-process-steps] button').first()).toBeEnabled();
    await page.locator(PREVIEW).evaluate((el, value) => {
      el.setAttribute('data-picture', value);
    }, picture);
    // Away from the rows: a pointer that rests on one would win over the scroll.
    await page.mouse.move(2, 2);
    return page.locator(ROWS).count();
  }

  test('goes through the projects with the scroll, both ways', async ({ page }) => {
    const count = await open(page, 'webgl');
    await scrollBlock(page, 0.75);
    await expect.poll(() => active(page)).toBe(0);
    await scrollBlock(page, 0.22);
    await expect.poll(() => active(page)).toBe(count - 1);
    await scrollBlock(page, 0.75);
    await expect.poll(() => active(page)).toBe(0);
  });

  test('leaves the project to the visitor without the canvas pictures', async ({ page }) => {
    await open(page, '');
    await scrollBlock(page, 0.75);
    await scrollBlock(page, 0.22);
    await page.waitForTimeout(200);
    expect(await active(page)).toBe(0);
    await expect(page.locator(PREVIEW)).toHaveCSS('opacity', '1');
  });

  test('a focused row wins over the scroll', async ({ page }) => {
    const count = await open(page, 'webgl');
    await scrollBlock(page, 0.5);
    await page
      .locator(ROWS)
      .last()
      .evaluate((row) => (row as HTMLElement).focus({ preventScroll: true }));
    await scrollBlock(page, 0.75);
    await page.waitForTimeout(200);
    expect(await active(page)).toBe(count - 1);
    await page
      .locator(ROWS)
      .last()
      .evaluate((row) => (row as HTMLElement).blur());
    await scrollBlock(page, 0.74);
    await expect.poll(() => active(page)).toBe(0);
  });

  for (const path of ['/', '/bs']) {
    test(`keeps the HTML cover on a View work jump and changes it on focus at ${path}`, async ({
      page,
    }) => {
      await page.goto(withFxOff(path));
      await page.locator('a[href="#selected-work"]').first().click();
      const preview = page.locator(PREVIEW);
      await expect(preview).toBeInViewport();
      await expect(preview).toHaveCSS('opacity', '1');
      const cover = preview.locator('img.current');
      const detail = preview.locator('img.detail');
      await expect(cover).toHaveAttribute('data-ready', '');
      await expect(cover).toHaveCSS('opacity', '1');
      await page.mouse.move(2, 2);
      await page.locator(ROWS).first().focus();
      await expect(detail).toHaveAttribute('data-ready', '');
      await expect(detail).toHaveCSS('opacity', '1');
      await page.locator(ROWS).nth(1).focus();
      await expect(detail).toHaveCSS('opacity', '0');
      await expect(cover).toHaveCSS('opacity', '1');
    });
  }

  test('gives keyboard focus priority over hover', async ({ page, isMobile }) => {
    test.skip(isMobile, 'No hover on touch projects.');
    await open(page, '');
    const rows = page.locator(ROWS);
    await rows.first().focus();
    await rows.nth(1).hover();
    await expect(rows.first()).toHaveAttribute('data-detail', '');
    await expect(rows.nth(1)).not.toHaveAttribute('data-detail', '');
    await rows.first().blur();
    await expect(rows.nth(1)).toHaveAttribute('data-detail', '');
  });

  test('a hovered row wins over the scroll', async ({ page, isMobile }) => {
    test.skip(isMobile, 'No hover on touch projects.');
    const count = await open(page, 'webgl');
    await scrollBlock(page, 0.7);
    await page.locator(ROWS).last().hover();
    await expect.poll(() => active(page)).toBe(count - 1);
    await page.mouse.move(2, 2);
    await scrollBlock(page, 0.75);
    await expect.poll(() => active(page)).toBe(0);
  });

  test('keeps the images and their alt text behind the canvas', async ({ page }) => {
    await open(page, 'webgl');
    await expect(page.locator(PREVIEW)).toHaveCSS('opacity', '0');
    const images = page.locator(`${PREVIEW} img`);
    await expect(images).toHaveCount(2);
    for (const alt of await images.evaluateAll((all) => all.map((i) => i.getAttribute('alt'))))
      expect(alt).toBeTruthy();
    // Back at once: the frame has no transition of its own.
    await page.locator(PREVIEW).evaluate((el) => el.setAttribute('data-picture', ''));
    expect(await page.locator(PREVIEW).evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    await expect(images.first()).toHaveCSS('opacity', '1');
  });
});

test.describe('project pictures with the FX', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });

  async function open(page: Page, fx: string): Promise<void> {
    test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
    await page.goto(`/?intro=off&fx=${fx}`);
    const canvas = page.locator('#fx');
    await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
      timeout: 15_000,
    });
    test.skip(
      (await canvas.getAttribute('data-fx-status')) !== 'running',
      'No hardware WebGL2 in this browser',
    );
    await page.mouse.move(2, 2);
  }

  const settled = (page: Page, index: number): Promise<void> =>
    expect(page.locator(PREVIEW)).toHaveAttribute('data-picture-settled', String(index), {
      timeout: 6000,
    });

  /** Steps down to the block as a wheel does, so the lazy images load on the way. */
  async function arrive(page: Page): Promise<void> {
    for (const share of [2, 1.4, 1, 0.72]) {
      await scrollBlock(page, share);
      await page.waitForTimeout(120);
    }
    await expect(page.locator(PREVIEW)).toHaveAttribute('data-picture', 'webgl', {
      timeout: 10_000,
    });
  }

  for (const fx of ['high', 'medium'] as const) {
    test(`the ${fx} tier builds and changes the picture`, async ({ page }) => {
      await open(page, fx);
      await arrive(page);
      await settled(page, 0);
      await page
        .locator(ROWS)
        .first()
        .evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
      await expect(page.locator(PREVIEW)).not.toHaveAttribute('data-picture-settled', '0');
      await settled(page, 1);
    });
  }

  test('keeps the mobile panel through a hero jump and a rapid scroll reversal', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page, 'medium');
    await page.locator('a[href="#selected-work"]').first().click();
    await page.mouse.move(2, 2);
    await settled(page, 0);
    await scrollBlock(page, -1);
    await expect(page.locator(PREVIEW)).toHaveAttribute('data-picture', '');
    await scrollBlock(page, 0.45);
    await expect(page.locator(PREVIEW)).toHaveAttribute('data-picture', 'webgl');
    await scrollBlock(page, 0.82);
    await scrollBlock(page, 0.3);
    await settled(page, 0);
  });

  test('the low tier keeps the HTML pictures', async ({ page }) => {
    await open(page, 'low');
    await scrollBlock(page, 0.6);
    await page.waitForTimeout(1500);
    await expect(page.locator(PREVIEW)).toHaveAttribute('data-picture', '');
    await expect(page.locator(PREVIEW)).toHaveCSS('opacity', '1');
  });

  test('keeps the first cover after focusing other projects, and fetches nothing twice', async ({
    page,
  }) => {
    const images: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'image') images.push(request.url());
    });
    await open(page, 'high');
    await arrive(page);
    const rows = page.locator(ROWS);
    for (let i = 0; i < 12; i += 1) {
      await rows
        .nth(i % (await rows.count()))
        .evaluate((row) => (row as HTMLElement).focus({ preventScroll: true }));
      await page.waitForTimeout(60);
    }
    await rows.last().evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
    await settled(page, 0);
    expect(new Set(images).size).toBe(images.length);
  });

  test('gives the HTML picture back at once when WebGL is lost', async ({ page }) => {
    await open(page, 'high');
    await arrive(page);
    await settled(page, 0);
    const opacity = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const canvas = document.querySelector<HTMLCanvasElement>('#fx');
          canvas?.addEventListener('webglcontextlost', () =>
            requestAnimationFrame(() => {
              const preview = document.querySelector('[data-orbit="work"]');
              resolve(preview ? getComputedStyle(preview).opacity : '');
            }),
          );
          const lose = canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context');
          Object.assign(window, { lose });
          lose?.loseContext();
        }),
    );
    expect(opacity).toBe('1');
    await expect(page.locator(`${PREVIEW} img`).first()).toHaveCSS('opacity', '1');
    await page.evaluate(() =>
      (window as unknown as { lose: { restoreContext: () => void } }).lose.restoreContext(),
    );
    await settled(page, 0);
  });

  test('is there again after leaving the page and coming back', async ({ page }) => {
    await open(page, 'high');
    await arrive(page);
    await settled(page, 0);
    await page
      .locator(ROWS)
      .first()
      .evaluate((link) => (link as HTMLElement).click());
    await expect(page).toHaveURL(/\/work\//);
    await page.goBack();
    await settled(page, 0);
  });
});
