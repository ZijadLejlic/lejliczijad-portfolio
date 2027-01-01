// Imports `test` from Playwright directly: the live half runs with FX on, which the stable fixture
// would switch off (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

import { stubTurnstile } from '../fixtures/turnstile';

// P1.QA.11: every page prints nothing to the console (no errors, no warnings, no uncaught
// exceptions, no failed or 4xx/5xx subresources) in every Playwright project: Chromium, WebKit and
// the two phone profiles (Firefox was dropped on 2026-12-06, prd.md §13).
//
// Each page is loaded twice. "static" is the stable mode the other specs use (`?fx=off`, reduced
// motion). "live" is what a visitor on a real device gets: FX on, motion allowed, so the WebGL
// chunk, the cursor and the page transitions all run. Add every new indexable page to PAGES.
// The one URL that is meant to answer 404. Chromium logs "Failed to load resource" for that
// document itself; any other 404 is a real broken asset and still fails.
const NOT_FOUND_PATH = '/this-page-does-not-exist';

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'about', path: '/about' },
  { name: 'contact', path: '/contact' },
  { name: 'work', path: '/work' },
  { name: 'lab', path: '/lab' },
  { name: 'lab experiment', path: '/lab/face-scan-explained' },
  { name: 'privacy', path: '/privacy' },
  { name: 'terms', path: '/terms' },
  { name: 'impressum', path: '/impressum' },
  { name: 'home in Bosnian', path: '/bs' },
  { name: 'contact in Bosnian', path: '/bs/contact' },
  { name: 'avicena in Bosnian', path: '/bs/work/avicena' },
  { name: '404', path: NOT_FOUND_PATH },
] as const;

// Time for the FX chunk to import (after `load` + idle, up to 2 s, tech.md §7.1) and run a few
// frames, so a warning printed by the renderer or the loop is caught.
const FX_SETTLE_MS = 3_500;

// Warnings the browser itself prints for headless WebGL without a GPU (CI), not the site code
// (see fx-boot.spec.ts and fx-renderer.spec.ts). The site falls back to the poster on both.
// The third is Astro's view transitions runtime under `pnpm dev` with reduced motion; the minified
// production build does not print it.
const EXPECTED_WARNINGS = [
  /GPU stall due to ReadPixels/,
  /Failed to create WebGL context/,
  /all view transition animations, including fallback animation, are disabled/,
];

// Playwright's WebKit fetches a preloaded font a second time for the @font-face rule (the preload
// is not reused, whatever the `crossorigin` and `type` spelling: tried in P1.QA.11) and then warns
// that the preload went unused. Chromium reuses it and stays silent. Whether real Safari does the
// same is for the device pass (P1.QA.08); until then WebKit-only, and only the preloads of
// build output under /_astro/.
const WEBKIT_PRELOAD_WARNING =
  /The resource \S+\/_astro\/\S+ was preloaded using link preload but not used within a few seconds/;

function collectProblems(page: Page, browserName: string): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    const type = message.type();
    if (type !== 'error' && type !== 'warning') return;
    if (new URL(message.location().url || 'http://x.invalid').pathname === NOT_FOUND_PATH) return;
    if (browserName === 'webkit' && WEBKIT_PRELOAD_WARNING.test(message.text())) return;
    if (type === 'warning' && EXPECTED_WARNINGS.some((pattern) => pattern.test(message.text()))) {
      return;
    }
    problems.push(`${type}: ${message.text()} (${message.location().url})`);
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => {
    // A navigation the next click aborts (view transition swap) is not a failed asset.
    if (request.failure()?.errorText.includes('ABORTED')) return;
    problems.push(`requestfailed: ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`);
  });
  page.on('response', (response) => {
    if (response.status() < 400) return;
    // The 404 page itself is a 404 document on purpose.
    if (
      response.request().isNavigationRequest() &&
      new URL(response.url()).pathname === NOT_FOUND_PATH
    )
      return;
    problems.push(`http ${response.status()}: ${response.url()}`);
  });
  return problems;
}

test.describe('static (?fx=off, reduced motion)', () => {
  for (const { name, path } of PAGES) {
    test(`${name} prints nothing to the console`, async ({ page, browserName }) => {
      await stubTurnstile(page);
      const problems = collectProblems(page, browserName);

      await page.goto(`${path}?fx=off`);
      await page.waitForLoadState('networkidle');

      expect(problems).toEqual([]);
    });
  }
});

test.describe('live (FX on, motion allowed)', () => {
  test.use({ reducedMotion: 'no-preference' });

  for (const { name, path } of PAGES) {
    test(`${name} prints nothing to the console`, async ({ page, browserName }) => {
      await stubTurnstile(page);
      const problems = collectProblems(page, browserName);

      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(FX_SETTLE_MS);

      expect(problems).toEqual([]);
    });
  }

  test('client-side navigation between pages prints nothing', async ({ page, browserName }) => {
    await stubTurnstile(page);
    const problems = collectProblems(page, browserName);

    await page.goto('/');
    await page.waitForTimeout(FX_SETTLE_MS);

    // Real navigations through the page transition, as a visitor makes them. `evaluate` clicks the
    // link directly so a phone's collapsed menu does not need opening for this check. The call
    // buttons also point to /contact, but they open the calendar.
    for (const href of ['/contact', '/work', '/']) {
      await page
        .locator(`a[href="${href}"]:not([data-cal-embed])`)
        .first()
        .evaluate((link) => {
          (link as HTMLAnchorElement).click();
        });
      await expect(page).toHaveURL(new RegExp(`${href === '/' ? '/$' : href}(\\?.*)?$`));
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(800);
    }

    expect(problems).toEqual([]);
  });
});
