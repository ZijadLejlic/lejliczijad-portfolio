// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

import { contrastRatio, parseHex } from '@/lib/contrast';
import { SHIELD_TEXT, parseShieldTone, type ShieldTone } from '@/lib/fx-shield';

import {
  addTestStyles,
  brightestPixels,
  contentBox,
  hideGlyphs,
  type Clip,
} from '../fixtures/contrast';

// P5.UP.15: the particles draw the page's theme to the right of its title and come apart with the
// first scroll; a page without a shape has none. The boxes are checked everywhere, the drawing needs
// hardware WebGL, so that part is skipped in CI. The stills for browsers without FX are covered by
// fx-poster.spec.ts.

const SHAPES = [
  { path: '/work', shape: 'windows', copy: '[data-shape-intro]' },
  { path: '/services', shape: 'layers', copy: '[data-shape-intro]' },
  { path: '/process', shape: 'path', copy: '[data-shape-intro]' },
  { path: '/estimate', shape: 'bars', copy: '[data-shape-intro]' },
  { path: '/contact', shape: 'calendar', copy: '[data-shape-intro]' },
  // The widest logo and the longest title.
  { path: '/work/karamujic-petrol', shape: 'logo', copy: '[data-shape-intro]' },
  { path: '/about', shape: 'head', copy: '.intro' },
] as const;
const SIZES = [
  { width: 320, height: 640 },
  { width: 390, height: 664 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;
/** Contrast over the live particles is measured here; the places above cover the rest. */
const CONTRAST_WIDTHS: readonly number[] = [320, 390, 768, 1440];
/** The path next to the steps of Process is the narrowest box, the logo on a phone the lowest. */
const MIN_BOX = { width: 60, height: 80 };
/** A channel (0..255) above this is a particle; the page colour is rgb(5, 5, 7). */
const DARK = 24;
/** The shape forms in 1.6 s, the head of a page opened directly in about 2 s. */
const FORMED_MS = 3500;

for (const { path, shape, copy } of SHAPES) {
  test(`the box on ${path} stays clear of the text at every size`, async ({ page }) => {
    await page.goto(`${path}?fx=off`);
    const box = page.locator(`[data-fx-shape="${shape}"]`);
    await expect(box).toHaveAttribute('aria-hidden', 'true');
    // Titles are larger with motion than with the suite's default of reduced motion.
    const layouts = (['no-preference', 'reduce'] as const).flatMap((motion) =>
      SIZES.map((size) => ({ motion, size })),
    );
    for (const { motion, size } of layouts) {
      await page.emulateMedia({ reducedMotion: motion });
      await page.setViewportSize(size);
      // The fallback font is narrower: measured before the swap, a title looks clear of the box.
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      // One read of the page, so the box and the text belong to the same layout.
      const problems = () =>
        box.evaluate(
          (element, { selector, min }) => {
            const area = element.getBoundingClientRect();
            const found: string[] = [];
            if (area.width < min.width || area.height < min.height)
              found.push('the box is too small');
            if (area.right > document.documentElement.clientWidth) found.push('the box sticks out');
            const { scrollWidth, clientWidth } = document.documentElement;
            if (scrollWidth > clientWidth) found.push('the page scrolls sideways');
            for (const block of document.querySelectorAll(selector)) {
              const range = document.createRange();
              range.selectNodeContents(block);
              const text = range.getBoundingClientRect();
              // Text for screen readers only is clipped, but its range is as wide as the words.
              const right = Math.min(text.right, block.getBoundingClientRect().right);
              const apart =
                right <= area.left ||
                text.left >= area.right ||
                text.bottom <= area.top ||
                text.top >= area.bottom;
              if (!apart) found.push(`over "${block.textContent.trim()}"`);
            }
            return found;
          },
          { selector: `${copy} [data-fx-shield]`, min: MIN_BOX },
        );
      await expect.poll(problems, { message: `${size.width}px, ${motion}` }).toEqual([]);
    }
  });
}

test.describe('with a GPU', () => {
  test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
  // Several live WebGL pages at once can stall a local GPU, so this part runs one test at a time.
  test.describe.configure({ mode: 'serial' });
  test.use({ reducedMotion: 'no-preference' });

  async function open(page: Page, path: string): Promise<void> {
    await page.goto(path);
    const canvas = page.locator('#fx');
    await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
      timeout: 20_000,
    });
    test.skip((await canvas.getAttribute('data-fx-status')) !== 'running', 'No hardware WebGL2');
    await expect(page.locator('[data-fx-poster]')).toHaveAttribute('data-fx-poster-faded', '');
  }

  /** The brightest channel the canvas alone puts on the screen. */
  async function brightest(page: Page): Promise<number> {
    const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
    const screen = { x: 0, y: 0, width, height };
    const [pixel] = await brightestPixels(page, await page.screenshot(), [screen]);
    return Math.max(...(pixel ?? [0]));
  }

  const canvasOnly =
    'body * { visibility: hidden !important; } #fx { visibility: visible !important; }';

  for (const { path } of SHAPES) {
    test(`${path} draws its shape, and scrolling takes it apart and back`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await open(page, `${path}?fx=high`);
      await addTestStyles(page, canvasOnly);
      await page.waitForTimeout(FORMED_MS);
      expect(await brightest(page)).toBeGreaterThan(150);
      const scrollTo = (top: number) =>
        page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top);
      await scrollTo(900);
      await expect.poll(() => brightest(page)).toBeLessThanOrEqual(DARK);
      await scrollTo(0);
      await expect.poll(() => brightest(page)).toBeGreaterThan(150);
    });
  }

  test('a page without a shape has no particles', async ({ page }) => {
    await open(page, '/faq?fx=high');
    await addTestStyles(page, canvasOnly);
    await page.waitForTimeout(500);
    expect(await brightest(page)).toBeLessThanOrEqual(DARK);
  });

  for (const { path, copy } of SHAPES) {
    for (const size of SIZES.filter(({ width }) => CONTRAST_WIDTHS.includes(width))) {
      test(`text on ${path} keeps its contrast at ${size.width}px`, async ({ page }) => {
        await page.setViewportSize(size);
        await open(page, `${path}?fx=high`);
        await page.waitForTimeout(FORMED_MS);
        const selector = `${copy} [data-fx-shield]`;
        await addTestStyles(page, hideGlyphs(selector));
        // `pnpm dev` puts its toolbar over the bottom of the screen.
        await addTestStyles(page, 'astro-dev-toolbar { display: none !important; }');
        const blocks = page.locator(selector);
        const clips: Clip[] = [];
        const tones: ShieldTone[] = [];
        for (let i = 0; i < (await blocks.count()); i += 1) {
          const clip = await contentBox(blocks.nth(i));
          if (!clip) continue;
          clips.push(clip);
          tones.push(parseShieldTone(await blocks.nth(i).getAttribute('data-fx-shield')));
        }
        expect(clips.length).toBeGreaterThan(1);
        const pixels = await brightestPixels(page, await page.screenshot(), clips);
        tones.forEach((tone, i) => {
          const pixel = pixels[i] ?? [255, 255, 255];
          const { color, ratio } = SHIELD_TEXT[tone];
          expect(
            contrastRatio(parseHex(color), pixel),
            `${tone} on rgb(${pixel.join(' ')})`,
          ).toBeGreaterThanOrEqual(ratio);
        });
      });
    }
  }
});
