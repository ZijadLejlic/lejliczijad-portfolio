// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

import { FACE_INTRO, FACE_INTRO_STORAGE_KEY } from '@/fx/face/intro';

// P1.FACE.06: the first time in a session the hero head is on screen, its points gather from the
// dust behind it and form the face within 2.5 s; the anchor reads `forming` meanwhile and `drawn` after.
// The intro never moves the layout and never becomes the LCP (the H1 stays the LCP). A reload in
// the same session shows the head formed at once. Needs hardware WebGL, so it is skipped in CI;
// the look is judged by eye (PR).

// The config emulates reduced motion, which keeps FX static; the intro needs the live vortex.
test.use({ reducedMotion: 'no-preference' });

const ANCHOR = '[data-fx-face]';
/** Polling slack on top of the intro's own duration. */
const SLACK_MS = 400;

interface Timeline {
  states: { state: string | null; at: number }[];
  lcp: { tag: string | undefined; at: number } | null;
  shift: number;
}

/** Records the anchor's states, the LCP element and the layout shift until the head is drawn. */
async function watch(page: Page): Promise<Timeline> {
  return page.evaluate(async (selector) => {
    const states: { state: string | null; at: number }[] = [];
    let lcp: { tag: string | undefined; at: number } | null = null;
    let shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const element = (entry as PerformanceEntry & { element?: Element }).element;
        lcp = { tag: element?.tagName, at: entry.startTime };
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        shift += (entry as PerformanceEntry & { value: number }).value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
    const start = performance.now();
    while (performance.now() - start < 15_000) {
      const state = document.querySelector(selector)?.getAttribute('data-fx-face') ?? null;
      if (states.at(-1)?.state !== state) states.push({ state, at: performance.now() });
      if (state === 'drawn') break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return { states, lcp, shift };
  }, ANCHOR);
}

async function open(page: Page, path: string): Promise<void> {
  test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
  await page.setViewportSize({ width: 1280, height: 800 });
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

test('forms the head from the dust within 2.5 s, without moving the layout', async ({ page }) => {
  await open(page, '/');
  const timeline = await watch(page);
  expect(statesOf(timeline)).toContain('forming');
  expect(statesOf(timeline).at(-1)).toBe('drawn');

  const forming = timeline.states.find((s) => s.state === 'forming');
  const drawn = timeline.states.find((s) => s.state === 'drawn');
  expect(drawn && forming ? drawn.at - forming.at : Infinity).toBeLessThanOrEqual(2500 + SLACK_MS);
  expect(FACE_INTRO.DURATION_S * 1000).toBeLessThanOrEqual(2500);

  // The canvas is fixed and behind the content: no shift, and the H1 stays the LCP.
  expect(timeline.shift).toBe(0);
  expect(timeline.lcp?.tag).toBe('H1');
  if (forming && timeline.lcp) expect(timeline.lcp.at).toBeLessThan(forming.at);

  expect(await page.evaluate((key) => sessionStorage.getItem(key), FACE_INTRO_STORAGE_KEY)).toBe(
    '1',
  );
});

test('plays only once per session', async ({ page }) => {
  await open(page, '/');
  await expect(page.locator(ANCHOR)).toHaveAttribute('data-fx-face', 'drawn', { timeout: 15_000 });
  // Same tab, same sessionStorage.
  await open(page, '/');
  const timeline = await watch(page);
  expect(statesOf(timeline)).not.toContain('forming');
  expect(statesOf(timeline).at(-1)).toBe('drawn');
});

test('can be skipped and replayed with ?intro=off|on', async ({ page }) => {
  await open(page, '/?intro=off');
  expect(statesOf(await watch(page))).not.toContain('forming');
  await open(page, '/?intro=on');
  expect(statesOf(await watch(page))).toContain('forming');
});
