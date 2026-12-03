import { describe, expect, it } from 'vitest';

import { contrastRatio, parseHex, relativeLuminance, type Rgb } from '@/lib/contrast';
import {
  SHIELD_PAGE_BG,
  SHIELD_TEXT,
  SHIELD_TONES,
  STRICTEST_SHIELD_TONE,
  fxShieldAttributes,
  linearToSrgb,
  parseShieldTone,
  shieldCeiling,
  shieldPlateAlpha,
} from '@/lib/fx-shield';
import shieldCss from '@/styles/fx-shield.css?raw';
import tokensCss from '@/styles/tokens.css?raw';

// P1.FX.12: the ceilings are the contrast guarantee, so this file checks the guarantee itself, not
// only the numbers: the brightest pixel the browser can show behind a shield, framebuffer ceiling
// plus the page showing through, still gives each tone its WCAG ratio.

function token(name: string): string {
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokensCss);
  if (!match?.[1]) throw new Error(`No --color-${name} in tokens.css`);
  return match[1].toLowerCase();
}

/** Worst displayed pixel behind a shield: every channel at ceiling + the page under the canvas. */
function worstPixel(ceiling: number): Rgb {
  const page = parseHex(SHIELD_PAGE_BG);
  const top = Math.round(ceiling * 255) + Math.max(...page);
  return [top, top, top];
}

describe('shield tones', () => {
  it('use the token colours', () => {
    expect(SHIELD_TEXT.text.color).toBe(token('text'));
    expect(SHIELD_TEXT.muted.color).toBe(token('text-muted'));
    expect(SHIELD_TEXT.accent.color).toBe(token('accent'));
    expect(SHIELD_TEXT.large.color).toBe(token('text'));
    expect(SHIELD_PAGE_BG).toBe(token('bg'));
  });

  it('the strictest tone also covers the other text colours allowed over the canvas', () => {
    const strictest = relativeLuminance(parseHex(SHIELD_TEXT[STRICTEST_SHIELD_TONE].color));
    for (const name of ['accent-hover', 'danger']) {
      expect(relativeLuminance(parseHex(token(name)))).toBeGreaterThanOrEqual(strictest);
    }
  });

  it('reads tones from markup and falls back to the strictest', () => {
    expect(parseShieldTone('muted')).toBe('muted');
    expect(parseShieldTone(' large ')).toBe('large');
    expect(parseShieldTone('')).toBe('accent');
    expect(parseShieldTone('bright')).toBe('accent');
    expect(parseShieldTone(null)).toBe('accent');
  });

  it('builds the attribute, or none', () => {
    expect(fxShieldAttributes('text')).toEqual({ 'data-fx-shield': 'text' });
    expect(fxShieldAttributes(false)).toEqual({});
  });
});

describe('shield ceilings', () => {
  it.each(SHIELD_TONES)('keep %s text at its ratio on the brightest possible pixel', (tone) => {
    const { color, ratio } = SHIELD_TEXT[tone];
    const ceiling = shieldCeiling(tone);
    expect(Number.isInteger(Math.round(ceiling * 255 * 1e6) / 1e6)).toBe(true);
    expect(contrastRatio(parseHex(color), worstPixel(ceiling))).toBeGreaterThanOrEqual(ratio);
  });

  it('order from strictest (accent) to loosest (large)', () => {
    const c = Object.fromEntries(SHIELD_TONES.map((t) => [t, shieldCeiling(t)]));
    expect(c['accent']).toBeLessThan(c['muted'] ?? 0);
    expect(c['muted']).toBeLessThan(c['text'] ?? 0);
    expect(c['text']).toBeLessThan(c['large'] ?? 0);
  });

  it('inverts the WCAG channel transform', () => {
    for (const v of [0, 0.002, 0.01, 0.2, 1]) {
      const s = Math.round(linearToSrgb(v) * 255);
      expect(relativeLuminance([s, s, s])).toBeCloseTo(v, 2);
    }
  });
});

describe('poster plates', () => {
  it.each(SHIELD_TONES)('keep %s text at its ratio over a pure white poster pixel', (tone) => {
    const { color, ratio } = SHIELD_TEXT[tone];
    const alpha = shieldPlateAlpha(tone);
    const page = parseHex(SHIELD_PAGE_BG);
    const shown = page.map((c) => Math.round(255 * (1 - alpha) + c * alpha)) as unknown as Rgb;
    expect(contrastRatio(parseHex(color), shown)).toBeGreaterThanOrEqual(ratio);
  });

  it.each(SHIELD_TONES)('match src/styles/fx-shield.css for %s', (tone) => {
    const match = new RegExp(`--fx-plate-${tone}:\\s*(\\d+)%`).exec(shieldCss);
    expect(match?.[1]).toBe(String(Math.round(shieldPlateAlpha(tone) * 100)));
  });
});
