// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

// P1.FX.20: on the 404 page the vortex particles fly in and spell "404" in the glyph anchor; the
// anchor reads `forming` meanwhile and `drawn` after, and its own text (the fallback) fades out.
// The canvas is fixed behind the content, so nothing moves the layout. Every visit to a 404 page
// plays the intro. Needs hardware WebGL, so the live part is skipped in CI; the look is judged by
// eye (PR). The fallback without FX is covered by tests/e2e/not-found.spec.ts.

// The config emulates reduced motion, which keeps FX static; the glyphs need the live vortex.
test.use({ reducedMotion: 'no-preference' });

const ANCHOR = '[data-fx-glyphs]';
const MISSING = '/this-page-does-not-exist';
/** The intro's budget (prd.md, like the head; points.ts cannot be imported here: it pulls GLSL). */
const INTRO_MAX_MS = 2500;
/** Polling slack on top of it. */
const SLACK_MS = 400;

interface Timeline {
  states: { state: string | null; at: number }[];
  shift: number;
}

/** Records the anchor's states and the layout shift until the text is drawn. */
async function watch(page: Page): Promise<Timeline> {
  return page.evaluate(async (selector) => {
    const states: { state: string | null; at: number }[] = [];
    let shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        shift += (entry as PerformanceEntry & { value: number }).value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
    const start = performance.now();
    while (performance.now() - start < 15_000) {
      const state = document.querySelector(selector)?.getAttribute('data-fx-glyphs') ?? null;
      if (states.at(-1)?.state !== state) states.push({ state, at: performance.now() });
      if (state === 'drawn') break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return { states, shift };
  }, ANCHOR);
}

async function open(page: Page, path: string, width = 1280): Promise<void> {
  test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 15_000,
  });
  test.skip(
    (await canvas.getAttribute('data-fx-status')) !== 'running',
    'No hardware WebGL2 in this browser',
  );
}

const statesOf = (timeline: Timeline): (string | null)[] => timeline.states.map((s) => s.state);

for (const width of [375, 1280]) {
  test(`spells 404 from the vortex within 2.5 s at ${width}px, without moving the layout`, async ({
    page,
  }) => {
    await open(page, MISSING, width);
    const timeline = await watch(page);
    expect(statesOf(timeline)).toContain('forming');
    expect(statesOf(timeline).at(-1)).toBe('drawn');
    const forming = timeline.states.find((s) => s.state === 'forming');
    const drawn = timeline.states.find((s) => s.state === 'drawn');
    expect(drawn && forming ? drawn.at - forming.at : Infinity).toBeLessThanOrEqual(
      INTRO_MAX_MS + SLACK_MS,
    );
    expect(timeline.shift).toBe(0);

    // The anchor's own text gives way to the particles.
    await expect(page.locator(`${ANCHOR} > *`)).toHaveCSS('opacity', '0');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('plays again on the next 404 page and shows the text formed with ?intro=off', async ({
  page,
}) => {
  await open(page, `${MISSING}?intro=off`);
  expect(statesOf(await watch(page))).not.toContain('forming');
  await open(page, MISSING);
  expect(statesOf(await watch(page))).toContain('forming');
});

test('leaves the glyphs behind on a page without an anchor', async ({ page }) => {
  await open(page, `${MISSING}?intro=off`);
  await expect(page.locator(ANCHOR)).toHaveAttribute('data-fx-glyphs', 'drawn', {
    timeout: 15_000,
  });
  await page.getByRole('main').getByRole('link', { name: 'Back to home' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Custom software for businesses that outgrew spreadsheets.',
  );
  await expect(page.locator(ANCHOR)).toHaveCount(0);
  await expect(page.locator('#fx')).toHaveAttribute('data-fx-status', 'running');
});
