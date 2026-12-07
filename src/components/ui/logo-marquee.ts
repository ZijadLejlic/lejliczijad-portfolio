// Pure rules for LogoMarquee (P1.DS.16): what a logo needs, and how big its <img> is.
import type { ImageMetadata } from 'astro';

/** Rendered logo height in CSS px. Keep equal to `--marquee-logo-height` (2.5rem at 16 px). */
export const LOGO_HEIGHT_PX = 40;

export interface MarqueeLogo {
  /** Client name. It is the logo's alt text, so it must be the name the logo shows. */
  name: string;
  /** Imported local image: SVG (preferred) or raster. */
  src: ImageMetadata;
  /** Optional link to the client's site (https only); opens in a new tab. */
  href?: string;
}

/**
 * Width and height attributes for a logo rendered LOGO_HEIGHT_PX tall. The ratio comes from the
 * source, so wide and square logos both reserve their real space (no layout shift).
 */
export function logoSize(
  src: Pick<ImageMetadata, 'width' | 'height'>,
  name: string,
): { width: number; height: number } {
  if (!(src.width > 0) || !(src.height > 0)) {
    throw new Error(`LogoMarquee logo "${name}" has no usable width and height.`);
  }
  return { width: Math.round((src.width / src.height) * LOGO_HEIGHT_PX), height: LOGO_HEIGHT_PX };
}

/** Fails the build on an empty list, a nameless or repeated logo, or a link that is not https. */
export function validateLogos(logos: readonly MarqueeLogo[]): readonly MarqueeLogo[] {
  if (logos.length === 0) {
    throw new Error('LogoMarquee needs at least one logo.');
  }
  const seen = new Set<string>();
  for (const logo of logos) {
    const name = logo.name.trim();
    if (name === '') {
      throw new Error('LogoMarquee: every logo needs a non-empty `name` (it is the alt text).');
    }
    if (seen.has(name.toLowerCase())) {
      throw new Error(`LogoMarquee: logo "${name}" is listed twice.`);
    }
    seen.add(name.toLowerCase());
    if (logo.href !== undefined && !/^https:\/\//i.test(logo.href)) {
      throw new Error(`LogoMarquee: href of "${name}" must start with https://.`);
    }
  }
  return logos;
}
