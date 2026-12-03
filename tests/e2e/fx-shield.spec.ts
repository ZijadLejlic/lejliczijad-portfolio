// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16). /_dev/shield exists in dev and preview builds only (src/lib/dev-pages.ts).
import { expect, test, type Locator, type Page } from '@playwright/test';

import { contrastRatio, parseHex, type Rgb } from '@/lib/contrast';
import { SHIELD_TEXT, parseShieldTone } from '@/lib/fx-shield';

// P1.FX.12: text over the vortex keeps WCAG AA contrast where the vortex is brightest. The glyphs
// are made transparent, then the screenshot behind each block's text (the box of its content, the
// area the shield covers) is searched for the brightest pixel over several frames, and that
// pixel's contrast with the block's text colour is checked. An unshielded probe on the core must
// get brighter than any shield allows, or the live test proves nothing. Headless browsers often have no hardware WebGL; then the live
// test is skipped and only the poster (static tier) is measured. Results: docs/design/p1-fx-12.

const SAMPLES = 6;
const SAMPLE_GAP_MS = 400;

const HIDE_GLYPHS = `
  [data-measure-tone], [data-measure-tone] * {
    color: transparent !important;
    background: none !important;
    text-decoration: none !important;
    border-color: transparent !important;
  }`;

interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Measured {
  tone: string;
  brightest: Rgb;
  ratio: number;
}

/** Brightest pixel (by WCAG luminance) of a PNG, decoded in the page. */
async function brightestPixel(page: Page, png: Buffer): Promise<Rgb> {
  return page.evaluate(async (base64) => {
    const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D context');
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const lin = (c: number) => {
      const v = c / 255;
      return v <= 0.040_45 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    let best: [number, number, number] = [0, 0, 0];
    let bestL = -1;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const l = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      if (l > bestL) {
        bestL = l;
        best = [r, g, b];
      }
    }
    return best;
  }, png.toString('base64'));
}

/** Box of the block's content, the area the shield tracker covers (src/fx/vortex/shields.ts). */
async function contentBox(block: Locator): Promise<Clip | null> {
  return block.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const box = range.getBoundingClientRect();
    // Only what is on screen can be captured (glyphs may overhang a viewport edge).
    const left = Math.max(box.left, 0);
    const top = Math.max(box.top, 0);
    const right = Math.min(box.right, innerWidth);
    const bottom = Math.min(box.bottom, innerHeight);
    return right > left && bottom > top
      ? { x: left, y: top, width: right - left, height: bottom - top }
      : null;
  });
}

async function measure(page: Page): Promise<{ blocks: Measured[]; probe: Rgb }> {
  await page.addStyleTag({ content: HIDE_GLYPHS });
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

  for (let sample = 0; sample < SAMPLES; sample += 1) {
    for (let i = 0; i < count; i += 1) {
      const block = blocks.nth(i);
      const tone = parseShieldTone(await block.getAttribute('data-measure-tone'));
      const clip = await contentBox(block);
      if (!clip) continue;
      const brightest = await brightestPixel(page, await page.screenshot({ clip }));
      const ratio = contrastRatio(parseHex(SHIELD_TEXT[tone].color), brightest);
      const previous = worst.get(i);
      if (!previous || ratio < previous.ratio) worst.set(i, { tone, brightest, ratio });
    }
    const probeBox = await page.locator('[data-measure-probe]').boundingBox();
    if (probeBox) {
      const pixel = await brightestPixel(page, await page.screenshot({ clip: probeBox }));
      if (pixel[0] + pixel[1] + pixel[2] > probe[0] + probe[1] + probe[2]) probe = pixel;
    }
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

test('text keeps its contrast over the live vortex core', async ({ page }) => {
  await page.goto('/_dev/shield?fx=high');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 15_000,
  });
  test.skip(
    (await canvas.getAttribute('data-fx-status')) !== 'running',
    'No hardware WebGL2 in this browser',
  );
  // Let the disk fill in before measuring.
  await page.waitForTimeout(3000);
  const result = await measure(page);
  report('live', result);
  expectRatios(result.blocks);
  // Without a shield the core breaks even large text; otherwise the vortex was not measured.
  expect(contrastRatio(parseHex(SHIELD_TEXT.large.color), result.probe)).toBeLessThan(
    SHIELD_TEXT.large.ratio,
  );
});

test('text keeps its contrast over the static poster', async ({ page }) => {
  await page.goto('/_dev/shield?fx=off');
  await expect(page.locator('[data-fx-poster]')).toHaveAttribute('data-state', 'visible');
  // The poster image is a CSS background; wait until it has decoded.
  await page.waitForLoadState('networkidle');
  const result = await measure(page);
  report('poster', result);
  expectRatios(result.blocks);
});
