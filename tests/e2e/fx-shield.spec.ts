// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16). /_dev/shield exists in dev and preview builds only (src/lib/dev-pages.ts).
import { expect, test, type Page } from '@playwright/test';

import { contrastRatio, parseHex, type Rgb } from '@/lib/contrast';
import { SHIELD_TEXT, parseShieldTone } from '@/lib/fx-shield';

import {
  addTestStyles,
  brightestPixels,
  contentBox,
  hideGlyphs,
  type Clip,
} from '../fixtures/contrast';

// P1.FX.12: text over the particles keeps WCAG AA contrast where they are brightest. The glyphs
// are made transparent, then the screenshot behind each block's text (the box of its content, the
// area the shield covers) is searched for the brightest pixel over several frames, and that
// pixel's contrast with the block's text colour is checked. An unshielded probe must get brighter
// than any shield allows, or the test proves nothing. Headless browsers often have no hardware
// WebGL; then the live test is skipped and only the static page, whose backdrop is plain white, is
// measured. Results: docs/design/p1-fx-12.

const SAMPLES = 6;
const SAMPLE_GAP_MS = 400;

interface Measured {
  tone: string;
  brightest: Rgb;
  ratio: number;
}

async function measure(page: Page): Promise<{ blocks: Measured[]; probe: Rgb }> {
  await addTestStyles(page, hideGlyphs('[data-measure-tone]'));
  // Firefox can hand the first screenshot the frame painted before the style applied, glyphs and
  // all; two animation frames make sure the hidden glyphs are on screen.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  const worst = new Map<number, Measured>();
  let probe: Rgb = [0, 0, 0];
  const blocks = page.locator('[data-measure-tone]');
  const count = await blocks.count();

  const tones = await Promise.all(
    Array.from({ length: count }, async (_, i) =>
      parseShieldTone(await blocks.nth(i).getAttribute('data-measure-tone')),
    ),
  );

  for (let sample = 0; sample < SAMPLES; sample += 1) {
    const clips: (Clip | null)[] = [];
    for (let i = 0; i < count; i += 1) clips.push(await contentBox(blocks.nth(i)));
    const probeBox = await page.locator('[data-measure-probe]').boundingBox();
    const regions = [...clips, probeBox].filter((clip): clip is Clip => clip !== null);
    const pixels = await brightestPixels(page, await page.screenshot(), regions);

    let next = 0;
    clips.forEach((clip, i) => {
      if (!clip) return;
      const brightest = pixels[next++] ?? [0, 0, 0];
      const tone = tones[i] ?? 'accent';
      const ratio = contrastRatio(parseHex(SHIELD_TEXT[tone].color), brightest);
      const previous = worst.get(i);
      if (!previous || ratio < previous.ratio) worst.set(i, { tone, brightest, ratio });
    });
    const pixel = probeBox ? pixels[next] : undefined;
    if (pixel && pixel[0] + pixel[1] + pixel[2] > probe[0] + probe[1] + probe[2]) probe = pixel;
    await page.waitForTimeout(SAMPLE_GAP_MS);
  }
  return { blocks: [...worst.values()], probe };
}

function report(label: string, result: { blocks: Measured[]; probe: Rgb }): void {
  const lines = result.blocks.map(
    (m) => `${m.tone}: ${m.ratio.toFixed(2)}:1 on rgb(${m.brightest.join(' ')})`,
  );
  test.info().annotations.push({
    type: label,
    description: `${lines.join(' · ')} · unshielded probe rgb(${result.probe.join(' ')})`,
  });
}

function expectRatios(blocks: Measured[]): void {
  expect(blocks.length).toBe(5);
  for (const m of blocks) {
    expect(m.ratio, `${m.tone} on rgb(${m.brightest.join(' ')})`).toBeGreaterThanOrEqual(
      SHIELD_TEXT[m.tone as keyof typeof SHIELD_TEXT].ratio,
    );
  }
}

/** Without a shield the backdrop breaks even large text; otherwise it was not measured. */
function expectBrightProbe(probe: Rgb): void {
  expect(contrastRatio(parseHex(SHIELD_TEXT.large.color), probe)).toBeLessThan(
    SHIELD_TEXT.large.ratio,
  );
}

/** `none` when the first measured block has no poster plate (src/styles/fx-shield.css). */
function plateContent(page: Page): Promise<string> {
  return page
    .locator('[data-measure-tone]')
    .first()
    .evaluate((el) => getComputedStyle(el, '::before').content);
}

test('text keeps its contrast over live particles', async ({ page }) => {
  // CI has only software WebGL: the FX runs, but too slowly to screenshot, so it times out.
  test.skip(
    Boolean(process.env.CI),
    'Needs a hardware GPU; measured locally (docs/design/p1-fx-12)',
  );
  // With reduced motion the page shows the white image itself, and `?fx=high` would still run.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/_dev/shield?fx=high');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 15_000,
  });
  test.skip(
    (await canvas.getAttribute('data-fx-status')) !== 'running',
    'No hardware WebGL2 in this browser',
  );
  // Once the poster has faded, the poster plates lift and the canvas shields alone hold contrast.
  await expect(page.locator('[data-fx-poster]')).toHaveAttribute('data-fx-poster-faded', '');
  await expect.poll(() => plateContent(page)).toBe('none');
  // Let the shape form before measuring.
  await page.waitForTimeout(3000);
  const result = await measure(page);
  report('live', result);
  expectRatios(result.blocks);
  expectBrightProbe(result.probe);
});

test('text keeps its contrast over a white still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/_dev/shield?fx=off');
  await expect(page.locator('[data-fx-poster]')).toHaveAttribute('data-state', 'visible');
  // Over the poster, every shielded block lays a plate (src/styles/fx-shield.css).
  await expect.poll(() => plateContent(page)).not.toBe('none');
  // The white backdrop fades in once the FX is known not to run.
  await expect(page.locator('.shield-page__backdrop img')).toHaveCSS('opacity', '1');
  const result = await measure(page);
  report('poster', result);
  expectRatios(result.blocks);
  expectBrightProbe(result.probe);
});

test('a poster plate never dims the text of the block before it', async ({ page }) => {
  // Tall enough for both blocks on a phone, where the outcome sits below the first screen.
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 1280, height: 1600 });
  await page.goto('/work/avicena?fx=off');
  await expect(page.locator('[data-fx-poster]')).toHaveAttribute('data-state', 'visible');
  await page.evaluate(() => document.fonts.ready);
  // The lower part of the last line is where the next block's plate used to reach.
  const clips: Clip[] = [];
  for (const selector of ['.case-study__title', '.case-study__outcome']) {
    const box = await contentBox(page.locator(selector));
    if (!box) throw new Error(`${selector} is not on screen`);
    const height = Math.round(box.height * 0.1);
    clips.push({ ...box, y: box.y + box.height - 2 * height, height });
  }
  const text = parseHex(SHIELD_TEXT.text.color);
  for (const pixel of await brightestPixels(page, await page.screenshot(), clips)) {
    expect(contrastRatio(text, pixel), `rgb(${pixel.join(' ')})`).toBeLessThan(1.1);
  }
});
