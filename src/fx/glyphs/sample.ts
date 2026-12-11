// Turns a line of text into points for the particle glyphs (P1.FX.20, tech.md §7.4). The text is
// drawn once into a small 2D canvas in the display font, and points are picked at random from its
// ink pixels; everything after the raster is pure, so the unit tests need no canvas.
//
// Model units: the ink's height is 1.0, the ink's bounding box is centred on the origin, y is up
// and z is a small per-point depth, so the shimmer and the flight from the vortex have some volume.

import type { Quality } from '../core/capabilities';

/** Points per tier (tech.md §7.2) and the cap on phones, like the face (FACE_MOBILE_MAX_POINTS). */
export const GLYPH_TIER_POINTS: Readonly<Record<Exclude<Quality, 'static'>, number>> = {
  high: 9000,
  medium: 6000,
  low: 3500,
};
export const GLYPH_MOBILE_MAX_POINTS = 4000;

export const GLYPH_SAMPLE = {
  /** Font size of the raster in px: enough detail for the counters of "4" and "0". */
  FONT_PX: 220,
  /** Same face and weight as the page's H1 (Clash Display 600, ADR-015). */
  FONT_FAMILY: "'Clash Display', 'Clash Display Fallback', sans-serif",
  FONT_WEIGHT: 600,
  /** Alpha (0..255) above which a raster pixel counts as ink. */
  INK_THRESHOLD: 128,
  /** Depth of the points, ± this share of the ink height. */
  DEPTH: 0.03,
} as const;

export function glyphBudget(quality: Exclude<Quality, 'static'>, mobile: boolean): number {
  const tier = GLYPH_TIER_POINTS[quality];
  return mobile ? Math.min(tier, GLYPH_MOBILE_MAX_POINTS) : tier;
}

/** A raster: one alpha byte per pixel, row by row from the top. */
export interface GlyphMask {
  alpha: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
}

export interface GlyphCloud {
  /** x, y, z per point, model units (ink height 1, centred). */
  positions: Float32Array;
  count: number;
  /** Size of the ink in model units: height is 1, width follows the text. */
  width: number;
  height: number;
  /** Ink area in model units² (share of the ink box that is ink, times its area). */
  inkArea: number;
}

/** A small seeded generator (mulberry32), so the same text gives the same cloud on every visit. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `count` points spread over the ink of the mask: each point takes a random ink pixel and a random
 * spot inside it, so the density is even and the dots never sit on a pixel grid. An empty mask
 * gives no points.
 */
export function sampleMask(
  mask: GlyphMask,
  count: number,
  options: { seed?: number; threshold?: number; depth?: number } = {},
): GlyphCloud {
  const threshold = options.threshold ?? GLYPH_SAMPLE.INK_THRESHOLD;
  const depth = options.depth ?? GLYPH_SAMPLE.DEPTH;
  const random = seededRandom(options.seed ?? 1);
  const { alpha, width, height } = mask;

  const ink: number[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((alpha[y * width + x] ?? 0) < threshold) continue;
      ink.push(y * width + x);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const total = ink.length === 0 ? 0 : Math.max(Math.floor(count), 0);
  const positions = new Float32Array(total * 3);
  if (total === 0) return { positions, count: 0, width: 0, height: 0, inkArea: 0 };

  // Pixel edges, so a one-pixel line still has height.
  const inkHeight = maxY + 1 - minY;
  const inkWidth = maxX + 1 - minX;
  const centerX = (minX + maxX + 1) / 2;
  const centerY = (minY + maxY + 1) / 2;
  for (let i = 0; i < total; i += 1) {
    const pixel = ink[Math.floor(random() * ink.length)] ?? 0;
    const px = (pixel % width) + random();
    const py = Math.floor(pixel / width) + random();
    positions[i * 3] = (px - centerX) / inkHeight;
    positions[i * 3 + 1] = (centerY - py) / inkHeight;
    positions[i * 3 + 2] = (random() * 2 - 1) * depth;
  }
  return {
    positions,
    count: total,
    width: inkWidth / inkHeight,
    height: 1,
    inkArea: ink.length / (inkHeight * inkHeight),
  };
}

/** The canvas font string for the glyph raster. */
export function glyphFont(fontPx: number = GLYPH_SAMPLE.FONT_PX): string {
  return `${GLYPH_SAMPLE.FONT_WEIGHT} ${fontPx}px ${GLYPH_SAMPLE.FONT_FAMILY}`;
}

/**
 * Draws `text` in the display font into a 2D canvas and returns its alpha (browser only). Waits for
 * the font, so the particles have the same shape as the page's headings; a font that never loads
 * falls back to the metric-matched fallback face, which is fine for a decoration.
 */
export async function rasterizeText(
  text: string,
  root: Document = document,
  fontPx: number = GLYPH_SAMPLE.FONT_PX,
): Promise<GlyphMask> {
  const font = glyphFont(fontPx);
  try {
    await root.fonts.load(font, text);
  } catch {
    // The fallback face draws the same digits.
  }
  const canvas = root.createElement('canvas');
  const measure = canvas.getContext('2d');
  if (!measure) throw new Error('No 2D canvas for the particle glyphs');
  measure.font = font;
  const metrics = measure.measureText(text);
  // Room for overhangs on every side; the ink box is found from the pixels, not the metrics.
  const pad = Math.ceil(fontPx * 0.25);
  canvas.width = Math.ceil(metrics.width) + pad * 2;
  canvas.height = Math.ceil(fontPx * 1.4) + pad * 2;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No 2D canvas for the particle glyphs');
  context.font = font;
  context.textBaseline = 'middle';
  context.fillStyle = '#fff';
  context.fillText(text, pad, canvas.height / 2);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3] ?? 0;
  return { alpha, width, height };
}
