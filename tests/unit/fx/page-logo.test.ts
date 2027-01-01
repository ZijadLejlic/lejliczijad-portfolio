import { existsSync, readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { LOGO_GRID, sampleLogo, type LogoRaster } from '@/fx/shapes/logo';

// The client's logo as points (P5.UP.16). The drawing itself is covered by
// tests/e2e/fx-page-shapes.spec.ts.

/** A raster from rows of characters: `#` white, `+` grey, anything else transparent. */
function raster(rows: readonly string[]): LogoRaster {
  const width = rows[0]?.length ?? 0;
  const data = new Uint8ClampedArray(width * rows.length * 4);
  rows.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell !== '#' && cell !== '+') return;
      const light = cell === '#' ? 255 : 90;
      data.set([light, light, light, 255], (y * width + x) * 4);
    });
  });
  return { data, width, height: rows.length };
}

describe('sampleLogo', () => {
  it('spreads the points over the ink, centred and in units of its height', () => {
    const logo = sampleLogo(raster(['......', '.####.', '.####.', '......']), 400);
    expect(logo?.width).toBe(2);
    expect(logo?.points).toHaveLength(1600);
    const xs = [...(logo?.points ?? [])].filter((_, i) => i % 4 === 0);
    const ys = [...(logo?.points ?? [])].filter((_, i) => i % 4 === 1);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...xs)).toBeLessThanOrEqual(1);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(-0.5);
    expect(Math.max(...ys)).toBeLessThanOrEqual(0.5);
    expect(xs.reduce((sum, x) => sum + x, 0) / xs.length).toBeCloseTo(0, 1);
  });

  it('keeps the top of the logo at the top', () => {
    const logo = sampleLogo(raster(['#.', '#.', '##']), 300);
    const right = [...(logo?.points ?? [])].flatMap((x, i, all) =>
      i % 4 === 0 && x > 0 ? [all[i + 1] ?? 0] : [],
    );
    expect(right.length).toBeGreaterThan(0);
    for (const y of right) expect(y).toBeLessThan(0);
  });

  it('gives a grey tile far fewer points than the light sign on it', () => {
    const logo = sampleLogo(raster(['++++##++++']), 1000);
    const light = [...(logo?.points ?? [])].filter((x, i) => i % 4 === 0 && Math.abs(x) <= 1);
    expect(light.length).toBeGreaterThan(700);
  });

  it('has nothing to draw without ink', () => {
    expect(sampleLogo(raster(['...', '...']), 10)).toBeNull();
  });

  it('agrees with the shader on the size of the texture', () => {
    const shader = readFileSync('src/fx/shaders/page-shapes.glsl', 'utf8');
    expect(shader).toContain(`const float LOGO_GRID = ${LOGO_GRID}.0;`);
  });
});

it('every case study has the logo of its client', () => {
  const slugs = readdirSync('src/content/projects', { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name);
  expect(slugs.length).toBeGreaterThan(0);
  for (const slug of slugs) {
    expect(existsSync(`src/content/clients/${slug}.json`), slug).toBe(true);
  }
});
