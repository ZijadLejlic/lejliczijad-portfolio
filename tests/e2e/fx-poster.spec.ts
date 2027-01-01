import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/stable';

// FxPoster (P1.FX.03). "Gotovo kad": no empty screen and no layout shift when the live canvas takes
// over from the poster. Runs on /_dev/ui with `?fx=off` (the stable fixture), where nothing starts
// the FX layer, so the poster is exactly what a `static` visitor sees.

const WIDTHS = [375, 768, 1280, 1920];

const posterState = () =>
  document.querySelector('[data-fx-poster]')?.getAttribute('data-state') ?? null;

test('the static poster is a decorative, click-through layer right under the canvas', async ({
  page,
}) => {
  await page.goto('/_dev/ui');
  const poster = page.locator('[data-fx-poster]');
  await expect(poster).toHaveCount(1);
  await expect(poster).toHaveAttribute('aria-hidden', 'true');
  await expect(poster).toHaveAttribute('data-astro-transition-persist', 'fx-poster');
  await expect(poster).toHaveAttribute('data-state', 'visible');

  const style = await poster.evaluate((el) => {
    const s = getComputedStyle(el);
    return { position: s.position, zIndex: s.zIndex, pointerEvents: s.pointerEvents };
  });
  expect(style).toEqual({ position: 'fixed', zIndex: '-1', pointerEvents: 'none' });

  // Poster before canvas in the DOM: same layer, so the canvas paints over it.
  const order = await page.evaluate(() => {
    const poster = document.querySelector('[data-fx-poster]');
    const canvas = document.querySelector('#fx');
    if (!poster || !canvas) return null;
    return poster.compareDocumentPosition(canvas) & Node.DOCUMENT_POSITION_FOLLOWING;
  });
  expect(order).toBeTruthy();

  // Never in hit testing, so it cannot catch a click meant for content.
  const hit = await page.evaluate(() =>
    document
      .elementsFromPoint(innerWidth / 2, innerHeight / 2)
      .some((el) => el.matches('[data-fx-poster]')),
  );
  expect(hit).toBe(false);
});

test('the poster paints a vortex AVIF over a CSS gradient where a page asks for it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const images: string[] = [];
  page.on('response', (response) => {
    if (response.url().includes('vortex-poster')) images.push(response.url());
  });
  await page.goto('/_dev/shield');
  // The still is added once the FX is known not to run.
  await expect(page.locator('#fx')).toHaveAttribute('data-fx-status', 'static');
  await page.waitForLoadState('networkidle');

  const background = await page.locator('[data-fx-poster]').evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.backgroundColor, image: s.backgroundImage, size: s.backgroundSize };
  });
  // The page color is the floor, the gradient is the second layer, the AVIF the first.
  expect(background.color).toBe('rgb(5, 5, 7)');
  expect(background.image).toContain('radial-gradient');
  expect(background.image).toContain('.avif');
  expect(background.size).toContain('cover');

  // One still is requested, never both: a phone does not download the desktop image.
  const viewport = page.viewportSize();
  const orientation = (viewport?.height ?? 0) > (viewport?.width ?? 0) ? 'portrait' : 'landscape';
  expect(images).toHaveLength(1);
  expect(images[0]).toContain(orientation);
});

// Lighthouse measured an LCP of 4.8 s on Process: without WebGL the still of the path arrives late,
// and on a large phone it covered more than the title. These two sizes leave the title the least room.
for (const size of [
  { width: 412, height: 915 },
  { width: 430, height: 932 },
]) {
  test(`the still on Process is not the largest paint at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
      const painted: string[] = [];
      Object.assign(window, { painted });
      if (!PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) return;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const { element } = entry as PerformanceEntry & { element?: Element | null };
          painted.push(element?.className ?? '');
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    const still = page.waitForResponse(/path-tall-poster/);
    await page.goto('/process');
    const supported = await page.evaluate(() =>
      PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint'),
    );
    test.skip(!supported, 'The browser does not report the largest paint.');
    await still;
    // The paints of the fade are reported two frames after it has ended.
    await page.locator('.page-shape').evaluate(async (el) => {
      await Promise.all(el.getAnimations({ subtree: true }).map((fade) => fade.finished));
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    const painted = await page.evaluate(() => (window as unknown as { painted: string[] }).painted);
    expect(painted.length).toBeGreaterThan(0);
    expect(painted.filter((name) => name.includes('page-shape'))).toEqual([]);
  });
}

// P5.UP.18: the right side of the hero is never empty.
test('Home shows the still of the head until the live head is drawn', async ({ page }) => {
  const face = page.locator('[data-fx-face]');
  const canvas = page.locator('#fx');
  await page.goto('/');
  await expect(canvas).toHaveAttribute('data-fx-status', 'static');
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    await page.emulateMedia({ reducedMotion });
    await expect(face).toHaveCSS('background-image', /head-poster/);
    await expect(face).toHaveCSS('opacity', '1');
    await expect(page.locator('[data-fx-poster]')).toHaveCSS(
      'background-image',
      /^radial-gradient/,
    );
  }

  // The states the FX goes through, set by hand: only a running FX with a head replaces the still.
  const set = (status: string, head: boolean) =>
    canvas.evaluate(
      (el, state) => {
        el.setAttribute('data-fx-status', state.status);
        el.toggleAttribute('data-fx-head', state.head);
      },
      { status, head },
    );
  for (const [status, head, opacity] of [
    ['loading', false, '1'],
    ['running', false, '1'],
    ['running', true, '0'],
    // Context lost, then a tier that fell to static, then a failure.
    ['loading', true, '1'],
    ['static', false, '1'],
    ['failed', false, '1'],
  ] as const) {
    await set(status, head);
    await expect(face, `${status}, head ${head}`).toHaveCSS('opacity', opacity);
  }
});

test('Home shows the still of the head without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  const face = page.locator('[data-fx-face]');
  await expect(face).toHaveCSS('background-image', /head-poster/);
  await expect(face).toHaveCSS('opacity', '1');
  await context.close();
});

/** Requests for the still of the head during one fresh visit to Home. */
async function headStillRequests(page: Page): Promise<string[]> {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('head-poster')) requests.push(request.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  return requests;
}

test('Home preloads the still of the head and downloads it once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // A URL that differs from the one in the CSS would download the image twice.
  expect(await headStillRequests(page)).toHaveLength(1);
  const preload = page.locator('link[rel="preload"][as="image"][href*="head-poster"]');
  const href = await preload.getAttribute('href');
  expect(href).toBeTruthy();
  const background = await page
    .locator('[data-fx-face]')
    .evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(background).toContain(href);
});

test('the other pages have no vortex, with reduced motion or without', async ({ page }) => {
  const poster = page.locator('[data-fx-poster]');
  for (const path of ['/work', '/faq']) {
    await page.goto(path);
    await expect(page.locator('#fx')).toHaveAttribute('data-fx-status', 'static');
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      await page.emulateMedia({ reducedMotion });
      await expect(poster).toHaveCSS('background-image', /^radial-gradient/);
    }
  }
});

test('a page shape shows its still where the FX does not run', async ({ page }) => {
  for (const [path, still] of [
    ['/work', /windows-poster/],
    ['/services', /layers-poster/],
    ['/process', /path-(wide|tall)-poster/],
    ['/estimate', /bars-poster/],
    ['/contact', /calendar-poster/],
    ['/about', /head-poster/],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('#fx')).toHaveAttribute('data-fx-status', 'static');
    const shape = page.locator('[data-fx-shape]');
    await expect(shape).toHaveAttribute('aria-hidden', 'true');
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      await page.emulateMedia({ reducedMotion });
      await expect
        .poll(() => shape.evaluate((el) => getComputedStyle(el, '::before').backgroundImage))
        .toMatch(still);
      await expect
        .poll(() => shape.evaluate((el) => getComputedStyle(el, '::before').opacity))
        .toBe('1');
    }
  }
});

test('a case study shows the logo itself where the FX does not run', async ({ page }) => {
  await page.goto('/work/avicena');
  await expect(page.locator('#fx')).toHaveAttribute('data-fx-status', 'static');
  const logo = page.locator('[data-fx-shape="logo"] img');
  await expect(logo).toHaveAttribute('alt', '');
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    await page.emulateMedia({ reducedMotion });
    await expect(logo).toHaveCSS('opacity', '1');
  }
});

test('the poster covers the viewport without horizontal overflow', async ({ page }) => {
  await page.goto('/_dev/ui');
  const height = page.viewportSize()?.height ?? 800;
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height });
    // WebKit reports the fixed poster's old box for a moment after a resize, so wait until layout
    // has caught up with the new viewport before measuring.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.querySelector('[data-fx-poster]')?.getBoundingClientRect().width ===
            document.documentElement.clientWidth,
        ),
      )
      .toBe(true);
    const result = await page.evaluate(() => {
      const rect = document.querySelector('[data-fx-poster]')?.getBoundingClientRect();
      return {
        left: rect?.left,
        top: rect?.top,
        width: rect?.width,
        height: rect?.height,
        viewport: document.documentElement.clientWidth,
        innerHeight,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(result.left).toBe(0);
    expect(result.top).toBe(0);
    expect(result.width).toBe(result.viewport);
    expect(result.height).toBeGreaterThanOrEqual(result.innerHeight);
    expect(result.overflow).toBeLessThanOrEqual(0);
  }
});

test('hiding and showing the poster causes no layout shift and leaves nothing painted', async ({
  page,
}) => {
  await page.goto('/_dev/ui');

  // Let late layout (web fonts, images, the footer clock) settle first: only the poster toggle may
  // be responsible for a height change below. Two equal reads in a row are not enough on a slow
  // CI WebKit, so the height must stay the same for several polls.
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  let before = -1;
  let stableReads = 0;
  await expect
    .poll(
      async () => {
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        stableReads = height === before ? stableReads + 1 : 0;
        before = height;
        return stableReads;
      },
      { intervals: [250] },
    )
    .toBeGreaterThanOrEqual(3);

  // Observe from here on, not `buffered`: the font swap during load moves the page's own contents
  // list by a few pixels, and that shift is not the poster's.
  await page.evaluate(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
        if (!shift.hadRecentInput) w.__cls += shift.value;
      }
    }).observe({ type: 'layout-shift' });
  });
  await page.evaluate(() => {
    document.querySelector('[data-fx-poster]')?.setAttribute('data-state', 'hidden');
  });
  const poster = page.locator('[data-fx-poster]');
  // Fade out, then visibility: hidden, so a hidden poster costs no painting.
  await expect(poster).toHaveCSS('visibility', 'hidden');
  await expect(poster).toHaveCSS('opacity', '0');
  expect(await page.evaluate(posterState)).toBe('hidden');

  await page.evaluate(() => {
    document.querySelector('[data-fx-poster]')?.setAttribute('data-state', 'visible');
  });
  await expect(poster).toHaveCSS('visibility', 'visible');
  await expect(poster).toHaveCSS('opacity', '1');

  const after = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight,
    cls: (window as unknown as { __cls: number }).__cls,
  }));
  expect(after.height).toBe(before);
  expect(after.cls).toBe(0);
});

test('the poster is not the largest contentful paint', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'The LCP entry type is Chromium-only.');
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: string[] };
    w.__lcp = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const lcp = entry as PerformanceEntry & { element: Element | null };
        w.__lcp.push(lcp.element?.matches('[data-fx-poster]') ? 'poster' : 'other');
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto('/_dev/ui');
  await page.waitForLoadState('networkidle');
  const entries = await page.evaluate(() => (window as unknown as { __lcp: string[] }).__lcp);
  expect(entries).not.toContain('poster');
});
