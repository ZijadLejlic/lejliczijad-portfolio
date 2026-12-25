import { describe, expect, it } from 'vitest';

import tokensCss from '@/styles/tokens.css?raw';

// Guards the fluid type scale in tokens.css (P1.DS.04). Font metrics are not available in Node,
// so the "longest word fits at 320 px" check lives in docs/design/typography.md; this test keeps
// the math sane: clamps are well-formed, the hierarchy holds at every width, body stays >= 16 px.

const ROOT_PX = 16;
const MIN_VIEWPORT = 320;
const MAX_VIEWPORT = 2560;
const SAMPLE_VIEWPORTS = [MIN_VIEWPORT, 375, 768, 1024, 1280, 1920, MAX_VIEWPORT];
const MIN_BODY_PX = 16;
const HIERARCHY = ['display', 'h1', 'h2', 'h3', 'lead', 'body'] as const;

type Clamp = { min: number; rem: number; vw: number; max: number; cap: number };

const CLAMP = /^clamp\(\s*([\d.]+)rem\s*,\s*([\d.]+)rem\s*\+\s*([\d.]+)vw\s*,\s*([\d.]+)rem\s*\)$/;
// Headings: `min(clamp(…), <n>vw)`, the cap for large user fonts.
const CAPPED = /^min\(\s*(clamp\(.+\))\s*,\s*([\d.]+)vw\s*\)$/;

function readFluidSize(name: string): Clamp {
  const declaration = new RegExp(`--text-${name}:\\s*([^;]+);`).exec(tokensCss);
  const value = declaration?.[1]?.trim() ?? '';
  const capped = CAPPED.exec(value);
  const match = CLAMP.exec(capped?.[1] ?? value);
  if (!match) throw new Error(`--text-${name} must be clamp(<rem>, <rem> + <vw>, <rem>)`);
  const [min, rem, vw, max] = match.slice(1).map(Number) as [number, number, number, number];
  return { min, rem, vw, max, cap: capped ? Number(capped[2]) : Infinity };
}

const fluidPx = ({ rem, vw }: Clamp, viewport: number, root = ROOT_PX) =>
  rem * root + (vw * viewport) / 100;
const resolvedPx = (c: Clamp, viewport: number, root = ROOT_PX) =>
  Math.min(
    c.max * root,
    Math.max(c.min * root, fluidPx(c, viewport, root)),
    (c.cap * viewport) / 100,
  );

const sizes = Object.fromEntries(HIERARCHY.map((name) => [name, readFluidSize(name)])) as Record<
  (typeof HIERARCHY)[number],
  Clamp
>;

describe('fluid type scale', () => {
  it.each(HIERARCHY)('--text-%s has min < max and reaches max by 2560 px', (name) => {
    const c = sizes[name];
    expect(c.min).toBeLessThan(c.max);
    expect(fluidPx(c, MAX_VIEWPORT)).toBeGreaterThanOrEqual(c.max * ROOT_PX);
  });

  it('keeps body text at 16 px or more at every width', () => {
    for (const viewport of SAMPLE_VIEWPORTS) {
      expect(resolvedPx(sizes.body, viewport)).toBeGreaterThanOrEqual(MIN_BODY_PX);
    }
  });

  // display and h1 are both 40 px on the smallest phones (approved trade-off so long words fit),
  // so that one step may be equal; every other step must be strictly larger.
  it.each(SAMPLE_VIEWPORTS)('keeps display >= h1 > h2 > h3 > lead > body at %i px', (viewport) => {
    const px = HIERARCHY.map((name) => resolvedPx(sizes[name], viewport));
    const [display = 0, h1 = 0, ...rest] = px;
    expect(display).toBeGreaterThanOrEqual(h1);
    [h1, ...rest].forEach((value, i, steps) => {
      if (i > 0) expect(steps[i - 1]).toBeGreaterThan(value);
    });
  });

  it.each(['display', 'h1', 'h2', 'h3'] as const)(
    '--text-%s is not capped at the default font from 320 px up',
    (name) => {
      for (const viewport of SAMPLE_VIEWPORTS) {
        const uncapped = { ...sizes[name], cap: Infinity };
        expect(resolvedPx(sizes[name], viewport)).toBe(resolvedPx(uncapped, viewport));
      }
    },
  );

  it('keeps the hierarchy on a phone with a 32 px browser font', () => {
    const [display = 0, ...rest] = HIERARCHY.map((name) => resolvedPx(sizes[name], 375, 32));
    expect(display).toBeGreaterThanOrEqual(rest[0] ?? Infinity);
    rest.forEach((value, i) => {
      if (i > 0) expect(rest[i - 1]).toBeGreaterThan(value);
    });
  });

  it('makes display larger than h1 from tablet width up', () => {
    for (const viewport of SAMPLE_VIEWPORTS.filter((v) => v >= 768)) {
      expect(resolvedPx(sizes.display, viewport)).toBeGreaterThan(resolvedPx(sizes.h1, viewport));
    }
  });
});
