// The client's logo as points for the particles (P5.UP.16, tech.md §7.7): the shape of a case study.
// The page has the logo in the box of the shape as an ordinary <img>, which is also its still where
// the FX does not run, so nothing is fetched twice. It is drawn once into a small 2D canvas, points
// are picked at random from its ink, and the shader (logoShape in page-shapes.glsl) reads them from a
// texture. Everything after the raster is pure, so the unit tests need no canvas.
import { DataTexture, FloatType, NearestFilter, RGBAFormat, Vector2, type IUniform } from 'three';

import { seededRandom } from '../glyphs/sample';

/** Side of the texture in texels, one point each. Keep equal to LOGO_GRID in page-shapes.glsl. */
export const LOGO_GRID = 128;
/** Longer side of the raster in px: enough for the thin letters of a wordmark. */
const RASTER_PX = 384;
/** Ink share at which a logo has the brightness the shader is tuned for. */
const REFERENCE_INK = 0.3;
/** How strongly light parts of a logo are preferred, and the weight below which nothing is drawn. */
const LIGHT_POWER = 2.5;
const MIN_WEIGHT = 0.02;
const MIN_GAIN = 0.6;
const MAX_GAIN = 1.3;

/** RGBA bytes per pixel, row by row from the top, like ImageData. */
export interface LogoRaster {
  data: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
}

export interface LogoPoints {
  /** x, y, light, 1 per point: units of the ink's height, centred, y up. */
  points: Float32Array;
  /** Width of the ink in units of its height. */
  width: number;
  /** Brightness that makes a full logo and a thin one look alike. */
  gain: number;
}

/**
 * `count` points spread over the ink. The logos are one-colour light versions on a transparent
 * ground (clients.ts), so light parts get the points and a grey tile behind them only a few.
 * Null when there is no ink.
 */
export function sampleLogo({ data, width, height }: LogoRaster, count: number): LogoPoints | null {
  const sums = new Float64Array(width * height);
  let total = 0;
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  for (let i = 0; i < sums.length; i += 1) {
    const channel = (offset: number): number => (data[i * 4 + offset] ?? 0) / 255;
    const luminance = 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
    const weight = channel(3) * luminance ** LIGHT_POWER;
    if (weight > MIN_WEIGHT) {
      const x = i % width;
      const y = Math.floor(i / width);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      total += weight;
    }
    sums[i] = total;
  }
  if (total === 0) return null;

  // Pixel edges, so a one-pixel line still has height.
  const inkWidth = maxX + 1 - minX;
  const inkHeight = maxY + 1 - minY;
  const random = seededRandom(1);
  const points = new Float32Array(count * 4);
  let pixel = 0;
  for (let i = 0; i < count; i += 1) {
    // One point per equal share of the ink, so there are no clumps and no holes.
    const wanted = ((i + random()) / count) * total;
    while (pixel < sums.length - 1 && (sums[pixel] ?? 0) <= wanted) pixel += 1;
    const x = (pixel % width) + random();
    const y = Math.floor(pixel / width) + random();
    points.set(
      [(x - (minX + maxX + 1) / 2) / inkHeight, ((minY + maxY + 1) / 2 - y) / inkHeight, 1, 1],
      i * 4,
    );
  }
  const share = total / (inkWidth * inkHeight);
  const gain = Math.min(Math.max(Math.sqrt(share / REFERENCE_INK), MIN_GAIN), MAX_GAIN);
  return { points, width: inkWidth / inkHeight, gain };
}

function rasterize(image: HTMLImageElement): LogoRaster | null {
  const scale = RASTER_PX / Math.max(image.naturalWidth, image.naturalHeight, 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(Math.round(image.naturalWidth * scale), 1);
  canvas.height = Math.max(Math.round(image.naturalHeight * scale), 1);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

export interface PageLogo {
  readonly uniforms: { uLogo: IUniform<DataTexture | null>; uLogoSize: IUniform<Vector2> };
  /** True once the logo in this box can be drawn; the first call for a box starts reading it. */
  read: (box: Element) => boolean;
  dispose: () => void;
}

export function createPageLogo(onError?: (error: unknown) => void): PageLogo {
  const uniforms = {
    uLogo: { value: null } as IUniform<DataTexture | null>,
    uLogoSize: { value: new Vector2(1, 1) },
  };
  let current: Element | null = null;

  function release(): void {
    uniforms.uLogo.value?.dispose();
    uniforms.uLogo.value = null;
  }

  async function load(box: Element): Promise<void> {
    const image = box.querySelector('img');
    if (!image) return;
    try {
      await image.decode();
      // The visitor may be on another page by now.
      if (current !== box) return;
      const raster = rasterize(image);
      const logo = raster && sampleLogo(raster, LOGO_GRID * LOGO_GRID);
      if (!logo) return;
      const texture = new DataTexture(logo.points, LOGO_GRID, LOGO_GRID, RGBAFormat, FloatType);
      texture.minFilter = texture.magFilter = NearestFilter;
      texture.needsUpdate = true;
      uniforms.uLogo.value = texture;
      uniforms.uLogoSize.value.set(logo.width, logo.gain);
    } catch (error) {
      onError?.(error);
    }
  }

  return {
    uniforms,
    read(box) {
      if (box !== current) {
        release();
        current = box;
        void load(box);
      }
      return uniforms.uLogo.value !== null;
    },
    dispose() {
      current = null;
      release();
    },
  };
}
