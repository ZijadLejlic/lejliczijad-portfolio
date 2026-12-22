// Pure rules behind the shared Picture wrapper (P1.DS.23). Kept out of the .astro file so unit
// tests can cover every build-time failure without rendering.

// Output formats for every image (tech.md §2: AVIF + WebP, the original stays as the fallback).
export const PICTURE_FORMATS = ['avif', 'webp'] as const;

// Candidate widths for fluid images, in CSS px. Astro skips any that exceed the source image.
export const PICTURE_WIDTHS = [480, 800, 1200] as const;

// `sizes` for the layouts images are placed in, measured against the built pages (P3.PERF.03).
// Full container width: 90rem minus gutters, and 95vw - 1rem is exactly the width inside the
// fluid gutter below that.
export const FULL_WIDTH_SIZES = '(min-width: 90rem) 84rem, calc(95vw - 1rem)';
export const FULL_WIDTH_WIDTHS = [480, 800, 1200, 1600, 2000];

// A card in <Grid min="lg" gap={6}>: three columns from 82em, two from 54em, else one.
export const CARD_GRID_SIZES = '(min-width: 82em) 27rem, (min-width: 54em) 47vw, 94vw';

/**
 * Format of the <img> fallback. Astro would turn a WebP source into a PNG many times its size;
 * the original format is the fallback (tech.md §2). Other sources keep Astro's default.
 */
export function resolveFallbackFormat(sourceFormat: string): 'webp' | undefined {
  return sourceFormat === 'webp' ? 'webp' : undefined;
}

// Pixel densities for fixed-size images such as avatars.
export const PICTURE_DENSITIES = [1, 2] as const;

// Alt text should describe the picture, not announce it (tech.md §12.3), and is never a filename.
const REDUNDANT_PREFIX = /^(?:an?\s+)?(?:image|picture)\s+(?:of|showing)\b/i;
const FILE_NAME = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i;

export interface AltInput {
  alt: string;
  /** Purely decorative image: alt must then be the empty string, stated on purpose. */
  decorative?: boolean;
}

/**
 * The alt text to render. A missing, blank or lazy alt fails the build (AGENTS.md §6.2); an empty
 * alt is accepted only together with `decorative`, so it is always a deliberate choice.
 */
export function resolveAlt({ alt, decorative = false }: AltInput, name: string): string {
  if (decorative) {
    if (alt !== '') {
      throw new Error(`${name}: a decorative image must have alt="" (got "${alt}").`);
    }
    return '';
  }
  const trimmed = alt.trim();
  if (trimmed === '') {
    throw new Error(
      `${name}: alt is required. Describe the image, or pass decorative with alt="".`,
    );
  }
  if (REDUNDANT_PREFIX.test(trimmed)) {
    throw new Error(`${name}: alt must not start with "image of" or "picture of" ("${trimmed}").`);
  }
  if (FILE_NAME.test(trimmed)) {
    throw new Error(`${name}: alt looks like a file name ("${trimmed}"). Describe the image.`);
  }
  return trimmed;
}

export interface SizingInput {
  width?: number;
  height?: number;
  widths?: readonly number[];
  densities?: readonly number[];
  sizes?: string;
}

export type Sizing =
  | { kind: 'fixed'; width: number; height: number; densities: number[] }
  | { kind: 'fluid'; widths: number[]; sizes: string };

function assertPositiveIntegers(values: readonly number[], what: string, name: string): void {
  if (values.length === 0 || values.some((value) => !Number.isInteger(value) || value <= 0)) {
    throw new Error(`${name}: ${what} must be a non-empty list of positive integers.`);
  }
}

/**
 * Fixed-size images (avatars) pass `width` and `height` and get srcset by density. Everything else
 * is fluid and must say how wide it renders (`sizes`), otherwise the browser assumes 100vw and
 * downloads the largest candidate for a thumbnail.
 */
export function resolveSizing(input: SizingInput, name: string): Sizing {
  const { width, height, widths, densities, sizes } = input;

  if (width !== undefined || height !== undefined) {
    if (width === undefined || height === undefined) {
      throw new Error(`${name}: pass width and height together.`);
    }
    if (widths !== undefined || sizes !== undefined) {
      throw new Error(`${name}: a fixed-size image uses densities, not widths or sizes.`);
    }
    assertPositiveIntegers([width, height], 'width and height', name);
    const resolved = [...(densities ?? PICTURE_DENSITIES)];
    assertPositiveIntegers(resolved, 'densities', name);
    return { kind: 'fixed', width, height, densities: resolved };
  }

  if (densities !== undefined) {
    throw new Error(`${name}: densities need a fixed width and height.`);
  }
  if (sizes === undefined || sizes.trim() === '') {
    throw new Error(
      `${name}: sizes is required for a fluid image, e.g. "(min-width: 48em) 50vw, 100vw".`,
    );
  }
  const resolved = [...(widths ?? PICTURE_WIDTHS)].sort((a, b) => a - b);
  assertPositiveIntegers(resolved, 'widths', name);
  return { kind: 'fluid', widths: resolved, sizes: sizes.trim() };
}

export interface LoadingInput {
  /** The LCP image or another image above the fold: loaded eagerly, at high priority. */
  priority?: boolean;
}

export interface Loading {
  loading: 'eager' | 'lazy';
  decoding: 'sync' | 'async';
  fetchpriority: 'high' | 'auto';
}

export function resolveLoading({ priority = false }: LoadingInput): Loading {
  return priority
    ? { loading: 'eager', decoding: 'sync', fetchpriority: 'high' }
    : { loading: 'lazy', decoding: 'async', fetchpriority: 'auto' };
}
