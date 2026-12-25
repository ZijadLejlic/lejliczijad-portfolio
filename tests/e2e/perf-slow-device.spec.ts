// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// and reduced motion (tech.md §16), and this test measures the live site.
import { devices, expect, test as base, type CDPSession, type Page } from '@playwright/test';

import { startHttp2Proxy } from '../fixtures/http2-proxy';

// P3.PERF.02: weak device test. Chromium's DevTools throttles the CPU 6× and the network to
// "Slow 4G", and the test measures on every page that exists:
// - LCP (largest-contentful-paint) and CLS on a cold load (fresh context, empty cache);
// - INP: the slowest interaction (event timing) over a few real taps, clicks and key presses;
// - FX FPS: rAF frame times while the vortex (and the head or the 404 glyphs) runs, in a first
//   window that includes the adaptive tier drops (tech.md §7.2) and a steady window after them,
//   plus the tier trail from the debug panel (`?fx=debug`, a second load).
//
// Two profiles: a phone (Pixel 7 emulation: 412 px, touch, mobile UA) and a weak laptop (1280 px).
// Only the CPU is slowed: the GPU stays the Mac's own, so FPS here is a CPU bound (simulation step,
// uniforms, DOM reads), not a phone GPU (P1.QA.08 covers real phones). Targets: LCP < 2.0 s,
// CLS < 0.05, INP < 200 ms (prd.md §2.2); FX ≥ 30 FPS on a phone and ≥ the governor floor on a
// laptop, or the tier falls back to `static` (NFR-03).
//
// A local server is measured through an HTTP/2 proxy, because production serves HTTP/2: over the
// HTTP/1.1 of `astro preview` LCP mostly counts how many files queue for 6 connections.
//
// Needs hardware WebGL, so it is skipped in CI and runs locally, headed, one worker (throttled
// tests in parallel would share the host CPU):
//   pnpm exec playwright test tests/e2e/perf-slow-device.spec.ts --project=chromium --headed --workers=1
// The report goes to the console and is attached to each test as JSON.

declare const process: { env: Record<string, string | undefined> };

const test = base.extend({
  baseURL: async ({ baseURL }, use) => {
    // A deployed site (https) already speaks HTTP/2.
    if (!baseURL?.startsWith('http://')) return use(baseURL);
    const proxy = await startHttp2Proxy(baseURL);
    await use(proxy.origin);
    proxy.close();
  },
  // The proxy's certificate is self-signed.
  ignoreHTTPSErrors: true,
});

test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
// File-level, so WebKit is never launched with the Chromium flags below.
test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'Throttling needs the DevTools protocol',
);

// A headed window behind other windows must keep drawing, or FPS would measure a paused loop.
test.use({
  launchOptions: {
    args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
  },
});

const CPU_RATE = 6;
/** DevTools "Slow 4G" (the old "Fast 3G"): 562.5 ms RTT, ~1.44 Mbps down, ~675 kbps up. */
const SLOW_4G = {
  offline: false,
  latency: 562.5,
  downloadThroughput: 180_000,
  uploadThroughput: 84_375,
} as const;

const LCP_MAX_MS = 2000;
const CLS_MAX = 0.05;
const INP_MAX_MS = 200;
/** NFR-03 on a phone; on a laptop the governor's own floor (tech.md §7.2). */
const FPS_MIN = { phone: 30, laptop: 50 } as const;
/** First window: drops happen here (each takes a 2 s averaging window). */
const FIRST_WINDOW_MS = 8000;
const STEADY_WINDOW_MS = 8000;

type ProfileName = keyof typeof FPS_MIN;

const PIXEL_7 = devices['Pixel 7'];
const PROFILES: Record<ProfileName, Parameters<typeof test.use>[0]> = {
  phone: {
    viewport: PIXEL_7.viewport,
    deviceScaleFactor: PIXEL_7.deviceScaleFactor,
    isMobile: PIXEL_7.isMobile,
    hasTouch: PIXEL_7.hasTouch,
    userAgent: PIXEL_7.userAgent,
  },
  laptop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
};

const PAGES = [
  { name: 'home', path: '/', fx: 'face' },
  { name: 'contact', path: '/contact', fx: null },
  { name: '404', path: '/perf-slow-device-missing', fx: 'glyphs' },
] as const;

interface Shift {
  at: number;
  value: number;
  nodes: string[];
}

interface LoadMetrics {
  lcpMs: number;
  lcpElement: string;
  cls: number;
  shifts: Shift[];
  fcpMs: number;
  protocol: string;
  fxStatus: string | null;
  fxImportMs: number | null;
}

interface FrameStats {
  frames: number;
  fps: number;
  p95Ms: number;
  over50Ms: number;
}

declare global {
  interface Window {
    __perf?: {
      lcp: { at: number; element: string }[];
      cls: number;
      shifts: Shift[];
      interactions: Map<number, { name: string; duration: number }>;
    };
    __frames?: () => Promise<number[]>;
  }
}

/** Runs in the page before any script: collects LCP, CLS and event timing entries. */
function observe(): void {
  const perf = {
    lcp: [] as { at: number; element: string }[],
    cls: 0,
    shifts: [] as Shift[],
    interactions: new Map(),
  };
  window.__perf = perf;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as (PerformanceEntry & { element?: Element | null })[]) {
      const el = e.element;
      perf.lcp.push({
        at: e.startTime,
        element: el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}` : '?',
      });
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as (PerformanceEntry & {
      value: number;
      hadRecentInput: boolean;
    })[]) {
      if (e.hadRecentInput) continue;
      perf.cls += e.value;
      const nodes = ((e as unknown as { sources?: { node?: Node | null }[] }).sources ?? []).map(
        (source) => {
          const el = source.node instanceof Element ? source.node : source.node?.parentElement;
          return el ? `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}` : '?';
        },
      );
      perf.shifts.push({ at: Math.round(e.startTime), value: e.value, nodes });
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as (PerformanceEntry & { interactionId: number })[]) {
      if (!e.interactionId) continue;
      const prev = perf.interactions.get(e.interactionId);
      if (!prev || e.duration > prev.duration) {
        perf.interactions.set(e.interactionId, { name: e.name, duration: e.duration });
      }
    }
    // 16 ms is the lowest threshold the API allows; shorter interactions read as < 16 ms.
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
}

async function throttle(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', SLOW_4G);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
  return cdp;
}

async function waitForFx(page: Page, fx: 'face' | 'glyphs' | null): Promise<void> {
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 60_000,
  });
  if ((await canvas.getAttribute('data-fx-status')) !== 'running' || !fx) return;
  const anchor = fx === 'face' ? '[data-fx-face]' : '[data-fx-glyphs]';
  const attr = fx === 'face' ? 'data-fx-face' : 'data-fx-glyphs';
  // The tier may fall to static before the shape is drawn; then there is nothing to wait for.
  await expect
    .poll(
      async () =>
        (await canvas.getAttribute('data-fx-status')) !== 'running' ||
        (await page.locator(anchor).getAttribute(attr)) === 'drawn',
      { timeout: 60_000 },
    )
    .toBe(true);
}

async function loadMetrics(page: Page): Promise<LoadMetrics> {
  return page.evaluate(() => {
    const perf = window.__perf;
    const lcp = perf?.lcp.at(-1);
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const ready = performance.getEntriesByName('fx:import')[0];
    const [navigation] = performance.getEntriesByType(
      'navigation',
    ) as PerformanceNavigationTiming[];
    return {
      lcpMs: lcp?.at ?? Number.NaN,
      lcpElement: lcp?.element ?? '?',
      cls: perf?.cls ?? Number.NaN,
      shifts: perf?.shifts ?? [],
      fcpMs: fcp?.startTime ?? Number.NaN,
      protocol: navigation?.nextHopProtocol ?? '?',
      fxStatus: document.querySelector('#fx')?.getAttribute('data-fx-status') ?? null,
      fxImportMs: ready?.startTime ?? null,
    };
  });
}

/** Frame intervals from rAF over `ms`, in the page's own clock (throttled time). */
async function frames(page: Page, ms: number): Promise<FrameStats> {
  const intervals = await page.evaluate(
    (duration) =>
      new Promise<number[]>((resolve) => {
        const out: number[] = [];
        let last = 0;
        const start = performance.now();
        const tick = (now: number): void => {
          if (last) out.push(now - last);
          last = now;
          if (now - start < duration) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
  const sorted = [...intervals].sort((a, b) => a - b);
  const total = intervals.reduce((sum, d) => sum + d, 0);
  return {
    frames: intervals.length,
    fps: total ? (intervals.length * 1000) / total : 0,
    p95Ms: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
    over50Ms: intervals.filter((d) => d > 50).length,
  };
}

/** A few real interactions per page and profile; returns the slowest (INP with < 50 of them). */
async function interact(page: Page, profile: ProfileName, name: string): Promise<number> {
  if (profile === 'phone' && name !== '404') {
    const open = page.getByRole('button', { name: 'Open menu' });
    await open.tap();
    await expect(page.locator('#mobile-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-menu')).toBeHidden();
    await open.tap();
    await page.getByRole('button', { name: 'Close menu' }).tap();
    await expect(page.locator('#mobile-menu')).toBeHidden();
  }
  if (name === 'contact') {
    const field = page.getByLabel('Name');
    await (profile === 'phone' ? field.tap() : field.click());
    await page.keyboard.type('Ada', { delay: 120 });
    const submit = page.getByRole('button', { name: 'Send message' });
    await submit.scrollIntoViewIfNeeded();
    // Validation runs (zod), errors render and focus moves to the first invalid field.
    await (profile === 'phone' ? submit.tap() : submit.click());
    await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
  } else {
    const h1 = page.locator('h1');
    await (profile === 'phone' ? h1.tap() : h1.click());
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
  }
  // Event timing entries are dispatched after the next paint.
  await page.waitForTimeout(1500);
  return page.evaluate(() =>
    Math.max(0, ...[...(window.__perf?.interactions.values() ?? [])].map((i) => i.duration)),
  );
}

async function tierTrail(page: Page): Promise<{ detected: string; tier: string; changes: string }> {
  const read = async (key: string): Promise<string> => {
    const cell = page.locator(`[data-fx-debug-row="${key}"]`);
    // The panel has no FX rows when the tier was static from the start.
    if ((await cell.count()) === 0) return '–';
    return ((await cell.textContent()) ?? '').trim();
  };
  return {
    detected: await read('detected'),
    tier: await read('tier'),
    changes: await read('tier-changes'),
  };
}

for (const profile of Object.keys(PROFILES) as ProfileName[]) {
  test.describe(`slow ${profile}`, () => {
    test.use({ ...PROFILES[profile], reducedMotion: 'no-preference' });

    for (const target of PAGES) {
      test(`${target.name}: LCP, INP and FX FPS`, async ({ page }, info) => {
        test.skip(info.project.name !== 'chromium', 'One run per profile (chromium project)');
        test.setTimeout(240_000);

        // 1. Cold load: LCP, CLS, then interactions for INP.
        await page.addInitScript(observe);
        await throttle(page);
        await page.goto(target.path, { waitUntil: 'load', timeout: 60_000 });
        await waitForFx(page, target.fx);
        const load = await loadMetrics(page);
        test.skip(load.fxStatus === 'failed', 'No hardware WebGL2');
        const inpMs = await interact(page, profile, target.name);

        // 2. FPS with the debug panel (a second, warm load), so the tier trail is readable.
        const separator = target.path.includes('?') ? '&' : '?';
        await page.goto(`${target.path}${separator}fx=debug`, {
          waitUntil: 'load',
          timeout: 60_000,
        });
        await waitForFx(page, target.fx);
        const status = await page.locator('#fx').getAttribute('data-fx-status');
        const first = status === 'running' ? await frames(page, FIRST_WINDOW_MS) : null;
        const steady = status === 'running' ? await frames(page, STEADY_WINDOW_MS) : null;
        const endStatus = await page.locator('#fx').getAttribute('data-fx-status');
        const trail = await tierTrail(page);

        const report = { profile, page: target.name, load, inpMs, first, steady, endStatus, trail };
        console.log(`\nP3.PERF.02 ${profile} ${target.name}\n${JSON.stringify(report, null, 2)}`);
        await info.attach(`perf-${profile}-${target.name}.json`, {
          body: JSON.stringify(report, null, 2),
          contentType: 'application/json',
        });

        expect.soft(load.protocol, 'protocol (as in production)').toMatch(/^h[23]$/);
        expect.soft(load.lcpMs, 'LCP (ms)').toBeLessThan(LCP_MAX_MS);
        expect.soft(load.cls, 'CLS').toBeLessThan(CLS_MAX);
        expect.soft(inpMs, 'INP (ms)').toBeLessThan(INP_MAX_MS);
        // FX either holds the frame rate on the tier it settled on or has fallen back to the poster.
        if (endStatus === 'running') {
          expect.soft(steady?.fps ?? 0, 'steady FX FPS').toBeGreaterThanOrEqual(FPS_MIN[profile]);
        } else {
          expect.soft(endStatus, 'FX fell back').toBe('static');
        }
      });
    }
  });
}
