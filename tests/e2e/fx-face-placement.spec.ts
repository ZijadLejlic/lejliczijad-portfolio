// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test } from '@playwright/test';

import { contrastRatio, parseHex, type Rgb } from '@/lib/contrast';
import { SHIELD_TEXT, parseShieldTone } from '@/lib/fx-shield';

import {
  addTestStyles,
  brightestPixels,
  contentBox,
  hideGlyphs,
  type Clip,
} from '../fixtures/contrast';

// P1.FACE.10, P1.FACE.13: wherever the head is placed (above the copy on a phone, behind it on a
// tablet, right of it on a desktop), every shielded text block in the hero keeps its WCAG contrast. The glyphs are made
// transparent and the brightest pixel behind each block's text is checked over several frames,
// as in fx-shield.spec.ts. Needs hardware WebGL, so it is skipped in CI. Results:
// docs/design/p1-face-10.

const SIZES = [
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 414, height: 896 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
] as const;
const SAMPLES = 4;
const SAMPLE_GAP_MS = 400;
const BLOCKS = '.hero [data-fx-shield]';

for (const size of SIZES) {
  test(`hero text keeps its contrast over the head at ${size.width}px`, async ({ page }) => {
    test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; measured locally');
    await page.setViewportSize(size);
    await page.goto('/?fx=high');
    const canvas = page.locator('#fx');
    await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
      timeout: 15_000,
    });
    test.skip(
      (await canvas.getAttribute('data-fx-status')) !== 'running',
      'No hardware WebGL2 in this browser',
    );
    await expect(page.locator('[data-fx-face]')).toHaveAttribute('data-fx-face', 'drawn', {
      timeout: 15_000,
    });
    await expect(page.locator('[data-fx-poster]')).toHaveAttribute('data-fx-poster-faded', '');
    await page.waitForTimeout(2000);

    await addTestStyles(page, hideGlyphs(BLOCKS));
    const blocks = page.locator(BLOCKS);
    const count = await blocks.count();
    expect(count).toBeGreaterThan(3);
    const tones = await Promise.all(
      Array.from({ length: count }, async (_, i) =>
        parseShieldTone(await blocks.nth(i).getAttribute('data-fx-shield')),
      ),
    );

    const worst = new Map<number, { tone: string; brightest: Rgb; ratio: number }>();
    for (let sample = 0; sample < SAMPLES; sample += 1) {
      const clips: (Clip | null)[] = [];
      for (let i = 0; i < count; i += 1) clips.push(await contentBox(blocks.nth(i)));
      const visible = clips.filter((clip): clip is Clip => clip !== null);
      const pixels = await brightestPixels(page, await page.screenshot(), visible);
      let next = 0;
      clips.forEach((clip, i) => {
        if (!clip) return;
        const brightest = pixels[next++] ?? [0, 0, 0];
        const tone = tones[i] ?? 'accent';
        const ratio = contrastRatio(parseHex(SHIELD_TEXT[tone].color), brightest);
        const previous = worst.get(i);
        if (!previous || ratio < previous.ratio) worst.set(i, { tone, brightest, ratio });
      });
      await page.waitForTimeout(SAMPLE_GAP_MS);
    }

    const measured = [...worst.values()];
    test.info().annotations.push({
      type: `${size.width}px`,
      description: measured
        .map((m) => `${m.tone}: ${m.ratio.toFixed(2)}:1 on rgb(${m.brightest.join(' ')})`)
        .join(' · '),
    });
    for (const m of measured) {
      expect(m.ratio, `${m.tone} on rgb(${m.brightest.join(' ')})`).toBeGreaterThanOrEqual(
        SHIELD_TEXT[m.tone as keyof typeof SHIELD_TEXT].ratio,
      );
    }
  });
}
