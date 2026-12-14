// Page-level SEO tags (P1.LAY.02, tech.md §12.1 and §12.3). Pure: SEO.astro only renders what
// `buildSeoMeta` returns, so every rule below is unit-testable without rendering a page.

import { site } from '@/data/site';
import { hreflangAlternates, LOCALE_META, splitLocale, type Locale } from '@/lib/i18n';
import { absoluteUrl, isoDate, type IsoDateInput } from '@/lib/seo/schema';

export type OgType = 'website' | 'article' | 'profile';

export interface SeoImage {
  /** Root-relative path or https URL. */
  src: string;
  /** Required: it becomes og:image:alt and twitter:image:alt. */
  alt: string;
  /** Pixel size; give both or neither. */
  width?: number;
  height?: number;
}

export interface SeoInput {
  /** Full document title, already formatted by the page. */
  title: string;
  description?: string;
  /** Path of the page. Query, fragment and trailing slash are dropped for the canonical URL. */
  path: string;
  /** Robots value for indexable pages, from the deploy environment (`ROBOTS_META`). */
  envRobots: string;
  /** Page-level noindex (404, dev pages): only title, description and robots are emitted. */
  noindex?: boolean;
  type?: OgType;
  image?: SeoImage;
  /** `article` only. */
  published?: IsoDateInput;
  modified?: IsoDateInput;
  tags?: readonly string[];
  /** Locales this page exists in; default is every enabled locale (src/lib/i18n.ts). */
  locales?: readonly Locale[];
}

export interface MetaTag {
  name?: string;
  property?: string;
  content: string;
}

export interface LinkTag {
  rel: 'canonical' | 'alternate';
  href: string;
  hreflang?: string;
}

export interface SeoMeta {
  title: string;
  meta: MetaTag[];
  links: LinkTag[];
}

export const NOINDEX_ROBOTS = 'noindex,nofollow';

/**
 * Canonical URL (tech.md §12.1): absolute, no trailing slash, no query, no fragment. A filter such
 * as `/work?type=app` therefore canonicalizes to `/work`. With `build.format: 'file'` Astro reports
 * the build-time pathname as `/index.html` or `/about.html`, so those file names are dropped too.
 */
export function canonicalUrl(path: string): string {
  return absoluteUrl(canonicalPath(path));
}

function canonicalPath(path: string): string {
  const bare = (path.split(/[?#]/)[0] ?? '')
    .replace(/(^|\/)index\.html$/, '$1')
    .replace(/\.html$/, '');
  const trimmed = bare.length > 1 ? bare.replace(/\/+$/, '') : bare;
  return trimmed === '' ? '/' : trimmed;
}

function checkImage(image: SeoImage): void {
  if (image.alt.trim() === '') throw new Error('SEO image needs a non-empty alt text.');
  if ((image.width === undefined) !== (image.height === undefined)) {
    throw new Error('SEO image needs both width and height, or neither.');
  }
}

function openGraph(
  input: SeoInput,
  canonical: string,
  type: OgType,
  ogLocale: string,
  published: string | undefined,
  modified: string | undefined,
): MetaTag[] {
  const { title, description, image, tags = [] } = input;
  const tags_: MetaTag[] = [
    { property: 'og:type', content: type },
    { property: 'og:title', content: title },
    ...(description ? [{ property: 'og:description', content: description }] : []),
    { property: 'og:url', content: canonical },
    { property: 'og:site_name', content: site.name },
    { property: 'og:locale', content: ogLocale },
  ];

  if (image) {
    tags_.push({ property: 'og:image', content: absoluteUrl(image.src) });
    if (image.width !== undefined && image.height !== undefined) {
      tags_.push(
        { property: 'og:image:width', content: String(image.width) },
        { property: 'og:image:height', content: String(image.height) },
      );
    }
    tags_.push({ property: 'og:image:alt', content: image.alt });
  }

  if (type === 'article') {
    if (published) tags_.push({ property: 'article:published_time', content: published });
    if (modified) tags_.push({ property: 'article:modified_time', content: modified });
    for (const tag of tags) tags_.push({ property: 'article:tag', content: tag });
  }
  return tags_;
}

function twitter(input: SeoInput): MetaTag[] {
  const { title, description, image } = input;
  return [
    { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' },
    { name: 'twitter:title', content: title },
    ...(description ? [{ name: 'twitter:description', content: description }] : []),
    ...(image
      ? [
          { name: 'twitter:image', content: absoluteUrl(image.src) },
          { name: 'twitter:image:alt', content: image.alt },
        ]
      : []),
  ];
}

export function buildSeoMeta(input: SeoInput): SeoMeta {
  const { title, description, noindex = false, type = 'website', image } = input;
  if (title.trim() === '') throw new Error('SEO title must not be empty.');
  if (description !== undefined && description.trim() === '') {
    throw new Error('SEO description must not be empty; omit it instead.');
  }

  const isArticle = type === 'article';
  if (!isArticle && (input.published || input.modified || input.tags?.length)) {
    throw new Error('published, modified and tags are only valid for og:type "article".');
  }
  if (image) checkImage(image);

  const robots = noindex ? NOINDEX_ROBOTS : input.envRobots;
  const meta: MetaTag[] = [
    ...(description ? [{ name: 'description', content: description }] : []),
    { name: 'robots', content: robots },
  ];

  // A page that is noindex on purpose has no use for a canonical URL, social cards or hreflang.
  if (noindex) return { title, meta, links: [] };

  const pagePath = canonicalPath(input.path);
  const canonical = absoluteUrl(pagePath);
  const { locale, path: barePath } = splitLocale(pagePath);
  const published = input.published === undefined ? undefined : isoDate(input.published);
  const modified = input.modified === undefined ? undefined : isoDate(input.modified);

  // hreflang is derived from src/lib/i18n.ts: only `x-default` while a single locale exists.
  const links: LinkTag[] = [
    { rel: 'canonical', href: canonical },
    ...hreflangAlternates(barePath, input.locales).map(({ hreflang, path }) => ({
      rel: 'alternate' as const,
      hreflang,
      href: absoluteUrl(path),
    })),
  ];

  return {
    title,
    meta: [
      ...meta,
      ...openGraph(input, canonical, type, LOCALE_META[locale].ogLocale, published, modified),
      ...twitter(input),
    ],
    links,
  };
}
