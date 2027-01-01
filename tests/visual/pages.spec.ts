import { expect, test } from '../fixtures/stable';

// P1.QA.02: full-page visual regression snapshots for every page at the four design breakpoints
// (tech.md §16). FX is off (`?fx=off` from the stable fixture) and motion is reduced, so the page is
// the static layout a visitor without WebGL sees; that is what these baselines guard.
//
// Baselines are Linux PNGs (`*-chromium-linux.png`), rendered in the Playwright Docker image that CI
// uses too, because font rasterizing differs per OS. Update them with `pnpm test:visual:update`
// (needs Docker), never from a Windows or macOS run. Every baseline change is reviewed by eye in the
// PR, like any other UI change.
//
// Add every new indexable page here (same list as tests/a11y/axe.spec.ts). Case studies join with
// the first real project (P1.WORK.08).
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'about', path: '/about' },
  { name: 'contact', path: '/contact' },
  { name: 'estimate', path: '/estimate' },
  { name: 'guide', path: '/guide/web-app-cost' },
  { name: 'work', path: '/work' },
  { name: 'lab', path: '/lab' },
  { name: 'lab-experiment', path: '/lab/face-scan-explained' },
  { name: 'privacy', path: '/privacy' },
  { name: 'terms', path: '/terms' },
  { name: 'impressum', path: '/impressum' },
  { name: 'home-bs', path: '/bs' },
  { name: '404', path: '/this-page-does-not-exist' },
] as const;

// tech.md §16: 360 / 768 / 1280 / 1920. Heights are common screens for each width; they matter
// because the hero is sized to the viewport.
const BREAKPOINTS = [
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
] as const;

// A fixed instant, so the live clock (footer, hero) and the footer's copyright year always render
// the same. Winter, so the zone reads CET.
const FROZEN_NOW = new Date('2026-01-15T10:30:00+01:00');

// Parts that change from run to run for reasons the snapshot is not about. The clocks are already
// frozen above; masking them as well keeps a time-format change from failing every page. The
// Turnstile slot holds a stub here and a third-party widget in production.
const DYNAMIC = ['[data-local-clock]', '.contact-form__turnstile', 'iframe'] as const;

// Anti-aliasing noise between runs on the same image stays well under this; a real layout change
// moves far more pixels.
const MAX_DIFF_PIXEL_RATIO = 0.002;

test.describe('visual snapshots', () => {
  // One engine is enough to catch layout regressions, and every extra project multiplies the
  // baselines to review. Cross-browser layout is covered by e2e and overflow tests.
  test.skip(
    ({ browserName, isMobile }) => browserName !== 'chromium' || isMobile,
    'Chromium only.',
  );

  for (const { name, path } of PAGES) {
    for (const viewport of BREAKPOINTS) {
      test(`${name} at ${viewport.width}px`, async ({ page }) => {
        await page.clock.setFixedTime(FROZEN_NOW);
        await page.setViewportSize(viewport);
        await page.goto(path);
        await page.waitForLoadState('load');

        // A full-page screenshot does not scroll, so lazy images below the fold would never load.
        await page.evaluate(async () => {
          const images = [...document.images];
          for (const img of images) img.loading = 'eager';
          await Promise.all(images.map((img) => img.decode().catch(() => undefined)));
          // The FX poster is a CSS background, which neither `load` nor document.images covers once
          // the FX status switches it on, so a slow run could be shot without it.
          const poster = document.querySelector('[data-fx-poster]');
          const urls = poster
            ? [...getComputedStyle(poster).backgroundImage.matchAll(/url\("([^"]+)"\)/g)]
            : [];
          await Promise.all(
            urls.map(([, url]) => {
              const still = new Image();
              still.src = url ?? '';
              return still.decode();
            }),
          );
          await document.fonts.ready;
        });

        await expect(page).toHaveScreenshot(`${name}-${viewport.width}.png`, {
          fullPage: true,
          mask: DYNAMIC.map((selector) => page.locator(selector)),
          maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO,
        });
      });
    }
  }
});
