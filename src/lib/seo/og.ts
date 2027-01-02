// Open Graph images (P1.SEO.03, tech.md §12.1). Every indexable page gets its own 1200×630 PNG at
// a path derived from its canonical URL, so SEO.astro can point og:image at it without the page
// doing anything, and the build integration (scripts/og/generate.ts) renders exactly the images
// the built HTML asks for. Pure: no file system, no rendering.

import { site } from '@/data/site';
import { pageLocale, splitLocale } from '@/lib/i18n';
import { canonicalUrl, type SeoImage } from '@/lib/seo/meta';

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
/** Root-relative folder of the generated images in the build output. */
export const OG_IMAGE_DIR = '/og';

/** Template per page type: the label above the headline and the top row change. */
export type OgTemplate = 'home' | 'page' | 'case-study' | 'article';

/** Separator between the page part and the name in titles (tech.md §12.1). */
const TITLE_SEPARATOR = ' — ';
/** Case study titles end in this instead of the name (tech.md §12.1); the label already says it. */
const CASE_STUDY_SUFFIXES = [`${TITLE_SEPARATOR}Case Study`, `${TITLE_SEPARATOR}studija slučaja`];

/** `/` → `/og/index.png`, `/work/avicena` → `/og/work/avicena.png`. */
export function ogImagePath(path: string): string {
  const pathname = new URL(canonicalUrl(path)).pathname;
  return `${OG_IMAGE_DIR}${pathname === '/' ? '/index' : pathname}.png`;
}

export function ogTemplate(path: string): OgTemplate {
  const { path: pathname } = splitLocale(new URL(canonicalUrl(path)).pathname);
  if (pathname === '/') return 'home';
  if (/^\/work\/[^/]+$/.test(pathname)) return 'case-study';
  if (/^\/blog\/[^/]+$/.test(pathname)) return 'article';
  return 'page';
}

/** Small label above the headline, in the language of the page at `path`. */
export function ogEyebrow(template: OgTemplate, path = '/'): string {
  switch (template) {
    case 'case-study':
      return pageLocale(path) === 'bs' ? 'Studija slučaja' : 'Case study';
    case 'article':
      return 'Insights';
    case 'home':
    case 'page':
      return pageLocale(path) === 'bs' ? 'Full-stack programer' : site.jobTitle;
  }
}

/**
 * Headline drawn on the card. The name is already on the card, so it is dropped from the title:
 * `Contact & Book a Call — Zijad Lejlić` → `Contact & Book a Call`. Home's title leads with the
 * name, so Home shows the name itself. A case study drops its ` — Case Study` suffix, which the
 * label above the headline already says.
 */
export function ogHeadline(title: string, template: OgTemplate): string {
  if (template === 'home') return site.name;
  const suffix = `${TITLE_SEPARATOR}${site.name}`;
  const prefix = `${site.name}${TITLE_SEPARATOR}`;
  let headline = title.trim();
  if (headline.endsWith(suffix)) headline = headline.slice(0, -suffix.length);
  else if (headline.startsWith(prefix)) headline = headline.slice(prefix.length);
  if (template === 'case-study') {
    const ending = CASE_STUDY_SUFFIXES.find((value) => headline.endsWith(value));
    if (ending) headline = headline.slice(0, -ending.length);
  }
  return headline.trim() === '' ? site.name : headline.trim();
}

/** The og:image SEO.astro uses when a page does not pass its own. */
export function defaultOgImage(path: string, title: string): SeoImage {
  const template = ogTemplate(path);
  const byline = `${site.name}, ${pageLocale(path) === 'bs' ? 'full-stack programer' : site.jobTitle}`;
  return {
    src: ogImagePath(path),
    alt: template === 'home' ? byline : `${ogHeadline(title, template)} · ${byline}`,
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
  };
}
