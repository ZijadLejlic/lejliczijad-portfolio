import { expect, test, type Page } from '@playwright/test';

import { withFxOff } from '../fixtures/fx-off';

// The flight through the vortex (P1.FX.24). The first group switches the stage on by hand, so the
// layout and the title run in every browser in CI; the second needs a real GPU and runs locally.

const STAGE = '[data-flight]';
const TITLE = '#selected-work-title';
const WIDTHS = [375, 768, 1280, 1920] as const;

const stageHeight = (page: Page): Promise<number> =>
  page.locator(STAGE).evaluate((stage) => stage.getBoundingClientRect().height);

const overflow = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Scrolls so that the top of the stage is `share` of the viewport height from its top. */
const scrollStage = (page: Page, share: number): Promise<void> =>
  page.evaluate(
    ([selector, line]) => {
      const top = document.querySelector(selector)?.getBoundingClientRect().top ?? 0;
      window.scrollBy({ top: top - line * window.innerHeight, behavior: 'instant' });
    },
    [STAGE, share] as const,
  );

/** How far the title is from its place: its own transform, 0 once it has landed. */
const titleOffset = (page: Page): Promise<number> =>
  page.locator('[data-flight-title]').evaluate((title) => {
    const { a, e } = new DOMMatrixReadOnly(getComputedStyle(title).transform);
    return Math.abs(a - 1) * 100 + Math.abs(e);
  });

test.describe('flight layout', () => {
  test.use({ reducedMotion: 'no-preference' });

  async function openStage(page: Page): Promise<void> {
    await page.goto(withFxOff('/'));
    await expect(page.locator(TITLE)).toHaveAttribute('data-reveal-state', 'pending');
    await page.locator(STAGE).evaluate((stage) => stage.setAttribute('data-flight', 'on'));
    // One element per word of "Selected work".
    await expect(page.locator(`${TITLE} > *`)).toHaveCount(2);
  }

  test('adds no height without the FX', async ({ page }) => {
    await page.goto(withFxOff('/'));
    const [stage, title] = [
      await stageHeight(page),
      await page.locator('[data-flight-title]').evaluate((el) => el.getBoundingClientRect().height),
    ];
    expect(Math.abs(stage - title)).toBeLessThan(1);
  });

  for (const width of WIDTHS) {
    test(`adds at most a fifth of a screen and no sideways scroll at ${width}px`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, 'Sets its own width.');
      await page.setViewportSize({ width, height: 800 });
      await page.goto(withFxOff('/'));
      await expect(page.locator(TITLE)).toHaveAttribute('data-reveal-state', 'pending');
      const before = await stageHeight(page);
      await page.locator(STAGE).evaluate((stage) => stage.setAttribute('data-flight', 'on'));
      const extra = (await stageHeight(page)) - before;
      expect(extra).toBeGreaterThan(60);
      // A pixel for rounding.
      expect(extra).toBeLessThanOrEqual(161);
      for (const share of [0.6, 0.2, -0.2, -0.5]) {
        await scrollStage(page, share);
        expect(await overflow(page)).toBeLessThanOrEqual(0);
      }
    });
  }

  test('puts the title in its place for print', async ({ page }) => {
    await openStage(page);
    await scrollStage(page, 0.7);
    await expect.poll(() => titleOffset(page)).toBeGreaterThan(5);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    expect(await titleOffset(page)).toBeLessThan(0.5);
    await expect(page.locator(TITLE)).toHaveAttribute('data-reveal-state', 'done');
  });

  test('brings the title out of the depth, to its place and back', async ({ page }) => {
    await openStage(page);
    const heading = page.locator(TITLE);
    // Still one h2 with its name.
    await expect(page.getByRole('heading', { level: 2, name: 'Selected work' })).toHaveCount(1);
    await scrollStage(page, 0.7);
    await expect(heading).toHaveAttribute('data-reveal-state', 'done', { timeout: 3000 });
    await expect.poll(() => titleOffset(page)).toBeGreaterThan(5);

    await page.evaluate(() => {
      document.querySelector('[data-selected-work]')?.scrollIntoView({ behavior: 'instant' });
    });
    await expect.poll(() => titleOffset(page)).toBeLessThan(0.5);

    await scrollStage(page, 0.7);
    await expect.poll(() => titleOffset(page)).toBeGreaterThan(5);
    await expect(heading).toHaveCSS('opacity', '1');
  });

  test('leaves a whole title wherever the scroll stops', async ({ page }) => {
    await openStage(page);
    const heading = page.locator(TITLE);
    // The words finish on their own time, so no stop can leave them at different sizes (P5.UP.02).
    for (const share of [0.75, 0.6, 0.45, 0.3, 0.6]) {
      await scrollStage(page, share);
      await expect(heading).toHaveAttribute('data-reveal-state', 'done', { timeout: 3000 });
      await expect(heading.locator('*')).toHaveCount(0);
      await expect(heading).toHaveText('Selected work');
    }
  });

  test('goes back to a plain title when the FX goes away', async ({ page }) => {
    await openStage(page);
    await page.locator(STAGE).evaluate((stage) => stage.setAttribute('data-flight', ''));
    const heading = page.locator(TITLE);
    await expect(heading.locator('*')).toHaveCount(0);
    await expect(heading).not.toHaveAttribute('aria-label', /./);
    await expect(heading).toHaveCSS('opacity', '1');
  });

  test('tabs from the last client logo past the pause control to the first project', async ({
    page,
    isMobile,
    browserName,
  }) => {
    test.skip(isMobile, 'No keyboard on touch projects.');
    await openStage(page);
    await page.locator('[data-orbit="clients"] a').last().focus();
    // Safari only tabs to links with Alt.
    const next = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press(next);
    await expect(page.getByRole('checkbox', { name: 'Pause logo animation' })).toBeFocused();
    // The flight itself adds no stop.
    await page.keyboard.press(next);
    const first = page.locator('[data-selected-work] a').first();
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport();
  });
});

test.describe('flight with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('adds no height even if the stage is on', async ({ page }) => {
    await page.goto('/');
    const before = await stageHeight(page);
    await page.locator(STAGE).evaluate((stage) => stage.setAttribute('data-flight', 'on'));
    expect(await stageHeight(page)).toBe(before);
  });
});

test.describe('flight with the FX', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });

  async function open(page: Page, fx: string): Promise<void> {
    test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
    await page.addInitScript(() => {
      const shifts = { total: 0 };
      Object.assign(window, { shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[])
          if (!entry.hadRecentInput) shifts.total += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(`/?intro=off&fx=${fx}`);
    const canvas = page.locator('#fx');
    await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
      timeout: 15_000,
    });
    test.skip(
      (await canvas.getAttribute('data-fx-status')) !== 'running',
      'No hardware WebGL2 in this browser',
    );
  }

  for (const [fx, value] of [
    ['high', 'on'],
    ['medium', 'on'],
    ['low', ''],
  ] as const) {
    test(`the ${fx} tier has ${value ? 'a' : 'no'} flight`, async ({ page }) => {
      await open(page, fx);
      await expect(page.locator(STAGE)).toHaveAttribute('data-flight', value);
    });
  }

  test('keeps the layout still while it flies there and back', async ({ page, isMobile }) => {
    test.skip(isMobile, 'No mouse wheel on touch projects.');
    // Every wheel step waits for a frame, so 40 of them pass the default 30 s when another page draws
    // WebGL at the same time.
    test.setTimeout(90_000);
    await open(page, 'high');
    await expect(page.locator(STAGE)).toHaveAttribute('data-flight', 'on');
    await page.mouse.move(640, 400);
    for (const direction of [1, -1])
      for (let i = 0; i < 20; i += 1) {
        await page.mouse.wheel(0, direction * 100);
        await page.waitForTimeout(40);
      }
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
    const total = await page.evaluate(
      () => (window as unknown as { shifts: { total: number } }).shifts.total,
    );
    expect(total).toBeLessThan(0.05);
  });

  test('is still there after leaving the page and coming back', async ({ page }) => {
    await open(page, 'high');
    await scrollStage(page, -0.2);
    const y = await page.evaluate(() => window.scrollY);
    // Not click(): Playwright would scroll the link into view first.
    await page
      .locator('[data-selected-work] a')
      .first()
      .evaluate((link) => (link as HTMLElement).click());
    await expect(page).toHaveURL(/\/work\//);
    await page.goBack();
    await expect(page.locator(STAGE)).toHaveAttribute('data-flight', 'on');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(y, -1);
  });
});
