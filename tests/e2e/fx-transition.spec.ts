// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

import { OUT_WAIT_MAX_MS, TRANSITION_ATTRIBUTE } from '@/fx/transitions/controller';

// P1.FX.14: the particle page transition. With the live vortex a click runs `out` (the page fades
// into the vortex) while the next page loads, swaps without the browser's View Transition, then
// runs `in`; the canvas stays the same element. Needs hardware WebGL, so that part is skipped in
// CI. Without FX (`?fx=off`, the same path as reduced motion and the static tier) navigation is
// Astro's own and the transition never starts.

// Several live WebGL pages at once can stall a local GPU, so this file runs one test at a time.
test.describe.configure({ mode: 'serial' });

const TOTAL_BUDGET_MS = 700;
/** Slack for the dev server's swap and for timers in a loaded test browser. */
const SLACK_MS = 150;

interface Timeline {
  events: Record<string, number>;
  phases: [number, string | null][];
}

async function recordNavigation(page: Page, href: string): Promise<Timeline> {
  await page.evaluate((attribute) => {
    const t0 = performance.now();
    const timeline: Timeline = { events: {}, phases: [] };
    (window as unknown as { __timeline: Timeline }).__timeline = timeline;
    for (const name of [
      'astro:before-preparation',
      'astro:after-preparation',
      'astro:after-swap',
    ]) {
      document.addEventListener(name, () => (timeline.events[name] = performance.now() - t0), {
        once: true,
      });
    }
    let last: string | null | undefined;
    const tick = (): void => {
      const phase = document.documentElement.getAttribute(attribute);
      if (phase !== last) timeline.phases.push([performance.now() - t0, phase]);
      last = phase;
      if (performance.now() - t0 < 2000) requestAnimationFrame(tick);
    };
    tick();
  }, TRANSITION_ATTRIBUTE);
  // Visible links only: on Home the header CTA hides next to the hero's own (P1.LAY.12).
  // Not a "Book a call" button either: it opens the calendar on the same page (P5.UP.03).
  await page.locator(`a[href="${href}"]:not([data-cal-embed]):visible`).first().click();
  await page.waitForURL(`**${href}`);
  await page.waitForTimeout(1500);
  return page.evaluate(() => (window as unknown as { __timeline: Timeline }).__timeline);
}

test.describe('with motion', () => {
  // The project default is reduced motion (playwright.config.ts), which keeps the transition off.
  test.use({ reducedMotion: 'no-preference' });

  for (const size of [
    { width: 375, height: 812 },
    { width: 1280, height: 800 },
  ]) {
    test(`runs the particle transition on a live tier at ${size.width}px`, async ({ page }) => {
      test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
      await page.setViewportSize(size);
      await page.goto('/?fx=high');
      const canvas = page.locator('#fx');
      await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
        timeout: 20_000,
      });
      test.skip((await canvas.getAttribute('data-fx-status')) !== 'running', 'No hardware WebGL2');
      const before = await canvas.elementHandle();

      const timeline = await recordNavigation(page, '/contact');
      const start = timeline.events['astro:before-preparation'] ?? Number.NaN;
      const prepared = timeline.events['astro:after-preparation'] ?? Number.NaN;
      const swapped = timeline.events['astro:after-swap'] ?? Number.NaN;

      // Out, then in, then nothing: the phases run in order and end.
      expect(timeline.phases.map(([, phase]) => phase).filter(Boolean)).toEqual(['out', 'in']);
      expect(timeline.phases.at(-1)?.[1]).toBeNull();
      // Navigation waits for the out half, but never more than OUT_WAIT_MAX_MS beyond the fetch.
      expect(prepared - start).toBeLessThanOrEqual(OUT_WAIT_MAX_MS + SLACK_MS);
      // The in half starts at the swap and the whole transition stays within budget.
      const end = timeline.phases.at(-1)?.[0] ?? Number.NaN;
      expect(end - swapped).toBeLessThanOrEqual(TOTAL_BUDGET_MS - 300 + SLACK_MS);

      // The same canvas, still drawing; the new page has no leftover effect on its content.
      expect(await canvas.evaluate((element, old) => element === old, before)).toBe(true);
      await expect(canvas).toHaveAttribute('data-fx-status', 'running');
      const main = page.locator('#main-content');
      await expect(main).toHaveCSS('opacity', '1');
      await expect(main).toHaveCSS('transform', 'none');
      expect(await main.evaluate((element) => element.getAnimations().length)).toBe(0);
      await expect(page.locator('#main-content h1')).toBeFocused();
      // Nothing reaches past the viewport while or after the page grows back in.
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        size.width,
      );
    });
  }
});

test('skips the particle transition under reduced motion, even with a forced tier', async ({
  page,
}) => {
  test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
  // `?fx=high` runs the vortex despite reduced motion; the transition must still stay off.
  await page.goto('/?fx=high');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 20_000,
  });
  test.skip((await canvas.getAttribute('data-fx-status')) !== 'running', 'No hardware WebGL2');
  const timeline = await recordNavigation(page, '/contact');
  expect(timeline.phases.filter(([, phase]) => phase !== null)).toEqual([]);
  await expect(page.locator('#main-content')).toHaveCSS('opacity', '1');
});

test('leaves navigation to Astro without FX', async ({ page }) => {
  await page.goto('/?fx=off');
  const timeline = await recordNavigation(page, '/contact');
  expect(timeline.events['astro:after-swap']).toBeDefined();
  expect(timeline.phases.filter(([, phase]) => phase !== null)).toEqual([]);
  await expect(page.locator('#main-content')).toHaveCSS('opacity', '1');
});
