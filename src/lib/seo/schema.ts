// Typed JSON-LD builders (P1.SEO.05, tech.md §12.2). Every page ships ONE `@graph`; nodes point at
// each other with `{ "@id": … }` references, so Person and WebSite are defined once per page and
// never repeated inline. Builders are pure and throw on bad input, so a mistake fails the build
// instead of shipping invalid structured data.

import { site } from '@/data/site';
import { ENABLED_LOCALES, LOCALE_META, splitLocale } from '@/lib/i18n';

export type JsonLdValue = string | number | boolean | JsonLdNode | JsonLdValue[];

export interface JsonLdNode {
  '@type'?: string | string[];
  '@id'?: string;
  [key: string]: JsonLdValue | undefined;
}

export interface JsonLdGraph {
  '@context': 'https://schema.org';
  '@graph': JsonLdNode[];
}

/** Date or an ISO 8601 string (`2026-11-28` or a full timestamp with a zone). */
export type IsoDateInput = Date | string;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const MAX_RATING = 5;
const MIN_RATING = 1;

/** Markets from tech.md §12.2 (ISO 3166-1 alpha-2). */
export const AREA_SERVED = [
  'DE',
  'AT',
  'CH',
  'GB',
  'IE',
  'US',
  'CA',
  'SE',
  'NO',
  'DK',
  'FI',
  'NL',
  'BE',
  'LU',
] as const;

export const SCHEMA_IDS = {
  website: `${site.url}/#website`,
  person: `${site.url}/#person`,
  service: `${site.url}/#service`,
} as const;

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/**
 * Root-relative path (`/work`) or https URL to an absolute URL. Paths keep the site's canonical
 * form (tech.md §12.1): no trailing slash, no query, no fragment.
 */
export function absoluteUrl(input: string): string {
  if (input.startsWith('/') && !input.startsWith('//')) {
    if (/[?#]/.test(input))
      throw new Error(`JSON-LD path "${input}" must not have a query or fragment.`);
    if (input.length > 1 && input.endsWith('/')) {
      throw new Error(`JSON-LD path "${input}" must not end with a slash.`);
    }
    return new URL(input, `${site.url}/`).href;
  }
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error(`JSON-LD URL "${input}" is not a root-relative path or an absolute URL.`);
  }
  if (url.protocol !== 'https:') throw new Error(`JSON-LD URL "${input}" must use https.`);
  return url.href;
}

/** `@id` of an entity that lives on a page, e.g. `entityId('/work/avicena', 'project')`. */
export function entityId(path: string, name: string): string {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`Invalid JSON-LD id name "${name}".`);
  return `${absoluteUrl(path)}#${name}`;
}

/** A reference node: points at an entity defined elsewhere in the same graph. */
export function ref(id: string): JsonLdNode {
  return { '@id': id };
}

export function isoDate(value: IsoDateInput): string {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new Error('JSON-LD date is invalid.');
    return value.toISOString();
  }
  if (!ISO_DATE.test(value)) throw new Error(`JSON-LD date "${value}" is not ISO 8601.`);
  return value;
}

/** Seconds to an ISO 8601 duration (`PT1H2M3S`), as schema.org expects for `duration`. */
export function isoDuration(totalSeconds: number): string {
  if (!Number.isInteger(totalSeconds) || totalSeconds <= 0) {
    throw new Error(
      `JSON-LD duration must be a positive whole number of seconds, got ${totalSeconds}.`,
    );
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `PT${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${seconds ? `${seconds}S` : ''}`;
}

function requireText(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`JSON-LD ${label} must not be empty.`);
  return trimmed;
}

/** Drops `undefined` fields so they never reach the output. */
function compact(node: JsonLdNode): JsonLdNode {
  return Object.fromEntries(Object.entries(node).filter(([, value]) => value !== undefined));
}

/** `en-US`, `bs-BA`: the language of the page at `path`. */
function pageLanguage(path: string): string {
  return languageTag(splitLocale(path).locale);
}

function languageTag(locale: keyof typeof LOCALE_META): string {
  return LOCALE_META[locale].ogLocale.replace('_', '-');
}

function socialProfiles(): string[] {
  return Object.values(site.social).filter((url): url is string => Boolean(url));
}

// ---------------------------------------------------------------------------------------------
// Site-wide nodes (every page)
// ---------------------------------------------------------------------------------------------

export function webSite(options: { description?: string } = {}): JsonLdNode {
  return compact({
    '@type': 'WebSite',
    '@id': SCHEMA_IDS.website,
    name: site.name,
    url: absoluteUrl('/'),
    description: options.description,
    inLanguage: ENABLED_LOCALES.map(languageTag),
    publisher: ref(SCHEMA_IDS.person),
  });
}

export interface PersonOptions {
  description?: string;
  /** Portrait, root-relative path or https URL. */
  image?: string;
  knowsAbout?: string[];
}

export function person(options: PersonOptions = {}): JsonLdNode {
  const profiles = socialProfiles();
  return compact({
    '@type': 'Person',
    '@id': SCHEMA_IDS.person,
    name: site.name,
    url: absoluteUrl('/'),
    jobTitle: site.jobTitle,
    email: site.email,
    description: options.description,
    image: options.image === undefined ? undefined : absoluteUrl(options.image),
    sameAs: profiles.length > 0 ? profiles : undefined,
    knowsAbout: options.knowsAbout?.length ? options.knowsAbout : undefined,
  });
}

export interface BreadcrumbItem {
  name: string;
  /** Root-relative path or https URL. */
  path: string;
}

/** The Home crumb of a trail that ends at `path`, in the language of that page. */
export function homeCrumb(path: string): BreadcrumbItem {
  return splitLocale(path).locale === 'bs'
    ? { name: 'Početna', path: '/bs' }
    : { name: 'Home', path: '/' };
}

/** Items run from the first crumb after Home to the current page; Home itself is added here. */
export function breadcrumbList(items: readonly BreadcrumbItem[]): JsonLdNode {
  const last = items.at(-1);
  if (!last) throw new Error('JSON-LD breadcrumb needs at least one item.');
  const crumbs: BreadcrumbItem[] = [homeCrumb(last.path), ...items];
  return {
    '@type': 'BreadcrumbList',
    '@id': entityId(last.path, 'breadcrumb'),
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: requireText(crumb.name, 'breadcrumb name'),
      item: absoluteUrl(crumb.path),
    })),
  };
}

// ---------------------------------------------------------------------------------------------
// Page-level nodes
// ---------------------------------------------------------------------------------------------

export type WebPageType =
  'WebPage' | 'AboutPage' | 'ContactPage' | 'CollectionPage' | 'ProfilePage';

export interface WebPageOptions {
  path: string;
  name: string;
  description: string;
  type?: WebPageType;
  /** Set when the page also emits a `breadcrumbList` for the same path. */
  breadcrumb?: boolean;
  /** `@id` of the entity this page is about (project, post, person …). */
  mainEntity?: string;
  datePublished?: IsoDateInput;
  dateModified?: IsoDateInput;
}

export function webPage(options: WebPageOptions): JsonLdNode {
  return compact({
    '@type': options.type ?? 'WebPage',
    '@id': entityId(options.path, 'webpage'),
    url: absoluteUrl(options.path),
    name: requireText(options.name, 'page name'),
    description: requireText(options.description, 'page description'),
    inLanguage: pageLanguage(options.path),
    isPartOf: ref(SCHEMA_IDS.website),
    breadcrumb: options.breadcrumb ? ref(entityId(options.path, 'breadcrumb')) : undefined,
    mainEntity: options.mainEntity === undefined ? undefined : ref(options.mainEntity),
    datePublished: options.datePublished === undefined ? undefined : isoDate(options.datePublished),
    dateModified: options.dateModified === undefined ? undefined : isoDate(options.dateModified),
  });
}

/** About page: a ProfilePage whose main entity is the site owner (tech.md §12.2). */
export function profilePage(options: Omit<WebPageOptions, 'type' | 'mainEntity'>): JsonLdNode {
  return webPage({ ...options, type: 'ProfilePage', mainEntity: SCHEMA_IDS.person });
}

export interface ProfessionalServiceOptions {
  description: string;
  areaServed?: readonly string[];
}

/** Home only. Founder points at the Person node. */
export function professionalService(options: ProfessionalServiceOptions): JsonLdNode {
  return {
    '@type': 'ProfessionalService',
    '@id': SCHEMA_IDS.service,
    name: site.name,
    url: absoluteUrl('/'),
    description: requireText(options.description, 'service description'),
    founder: ref(SCHEMA_IDS.person),
    areaServed: (options.areaServed ?? AREA_SERVED).map((code) => ({
      '@type': 'Country',
      name: code,
    })),
  };
}

export interface ServiceOptions {
  path: string;
  name: string;
  description: string;
  serviceType?: string;
}

export function service(options: ServiceOptions): JsonLdNode {
  return compact({
    '@type': 'Service',
    '@id': entityId(options.path, 'service'),
    name: requireText(options.name, 'service name'),
    description: requireText(options.description, 'service description'),
    url: absoluteUrl(options.path),
    serviceType: options.serviceType,
    provider: ref(SCHEMA_IDS.person),
  });
}

export interface FaqEntry {
  question: string;
  /** Plain text. */
  answer: string;
}

export function faqPage(options: { path: string; questions: readonly FaqEntry[] }): JsonLdNode {
  if (options.questions.length === 0)
    throw new Error('JSON-LD FAQPage needs at least one question.');
  return {
    '@type': 'FAQPage',
    '@id': entityId(options.path, 'faq'),
    mainEntity: options.questions.map((entry) => ({
      '@type': 'Question',
      name: requireText(entry.question, 'FAQ question'),
      acceptedAnswer: { '@type': 'Answer', text: requireText(entry.answer, 'FAQ answer') },
    })),
  };
}

export interface BlogPostingOptions {
  path: string;
  headline: string;
  description: string;
  /** Cover image, root-relative path or https URL. */
  image: string;
  datePublished: IsoDateInput;
  dateModified?: IsoDateInput;
  keywords?: string[];
}

export function blogPosting(options: BlogPostingOptions): JsonLdNode {
  return compact({
    '@type': 'BlogPosting',
    '@id': entityId(options.path, 'post'),
    headline: requireText(options.headline, 'post headline'),
    description: requireText(options.description, 'post description'),
    url: absoluteUrl(options.path),
    image: [absoluteUrl(options.image)],
    datePublished: isoDate(options.datePublished),
    dateModified: isoDate(options.dateModified ?? options.datePublished),
    inLanguage: 'en-US',
    keywords: options.keywords?.length ? options.keywords.join(', ') : undefined,
    // The post is the main content of its own page; the WebPage points back via `mainEntity`.
    mainEntityOfPage: ref(entityId(options.path, 'webpage')),
    isPartOf: ref(SCHEMA_IDS.website),
    author: ref(SCHEMA_IDS.person),
    publisher: ref(SCHEMA_IDS.person),
  });
}

// ---------------------------------------------------------------------------------------------
// Case study nodes
// ---------------------------------------------------------------------------------------------

export interface CreativeWorkOptions {
  path: string;
  /** `SoftwareApplication` for apps, `CreativeWork` for sites and videos. */
  type?: 'CreativeWork' | 'SoftwareApplication';
  name: string;
  description: string;
  image: string;
  datePublished: IsoDateInput;
  dateModified?: IsoDateInput;
  /** Live site, only with permission (AGENTS.md §7). */
  liveUrl?: string;
  /** Only meaningful for `SoftwareApplication`, e.g. `BusinessApplication`. */
  applicationCategory?: string;
  keywords?: string[];
}

export function creativeWork(options: CreativeWorkOptions): JsonLdNode {
  const type = options.type ?? 'CreativeWork';
  if (options.applicationCategory !== undefined && type !== 'SoftwareApplication') {
    throw new Error('JSON-LD applicationCategory is only valid on a SoftwareApplication.');
  }
  return compact({
    '@type': type,
    '@id': entityId(options.path, 'project'),
    name: requireText(options.name, 'project name'),
    description: requireText(options.description, 'project description'),
    url: options.liveUrl === undefined ? absoluteUrl(options.path) : absoluteUrl(options.liveUrl),
    image: absoluteUrl(options.image),
    datePublished: isoDate(options.datePublished),
    dateModified: options.dateModified === undefined ? undefined : isoDate(options.dateModified),
    applicationCategory: options.applicationCategory,
    keywords: options.keywords?.length ? options.keywords.join(', ') : undefined,
    creator: ref(SCHEMA_IDS.person),
  });
}

export interface VideoObjectOptions {
  /** Page the video appears on. */
  path: string;
  /** A YouTube id, or the root-relative URL of a video hosted on this site. */
  source: { youtubeId: string } | { url: string };
  name: string;
  description: string;
  /** Poster, root-relative path or https URL. */
  thumbnailUrl: string;
  uploadDate: IsoDateInput;
  durationSeconds?: number;
}

/** Where the video lives: its id on the page and the URLs a crawler may open. */
function videoSource(source: VideoObjectOptions['source']): {
  key: string;
  contentUrl: string;
  embedUrl?: string;
} {
  if ('url' in source) {
    const file = source.url.split('/').at(-1) ?? '';
    return { key: file.replace(/\.[^.]+$/, ''), contentUrl: absoluteUrl(source.url) };
  }
  const { youtubeId } = source;
  if (!YOUTUBE_ID.test(youtubeId)) {
    throw new Error(`JSON-LD video id "${youtubeId}" is not a valid YouTube id.`);
  }
  return {
    key: youtubeId.toLowerCase(),
    contentUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`,
  };
}

export function videoObject(options: VideoObjectOptions): JsonLdNode {
  const { key, contentUrl, embedUrl } = videoSource(options.source);
  return compact({
    '@type': 'VideoObject',
    '@id': entityId(options.path, `video-${key}`),
    name: requireText(options.name, 'video name'),
    description: requireText(options.description, 'video description'),
    thumbnailUrl: [absoluteUrl(options.thumbnailUrl)],
    uploadDate: isoDate(options.uploadDate),
    duration:
      options.durationSeconds === undefined ? undefined : isoDuration(options.durationSeconds),
    contentUrl,
    embedUrl,
  });
}

export interface ReviewOptions {
  path: string;
  /** `@id` of the work being reviewed (never the review itself). */
  itemReviewed: string;
  authorName: string;
  authorRole?: string;
  /** Published verbatim (AGENTS.md §7); the caller passes the testimonial text untouched. */
  quote: string;
  /** Language of `quote` as a BCP 47 code (`bs`); left out for English. */
  language?: string;
  rating?: number;
  datePublished?: IsoDateInput;
}

export function review(options: ReviewOptions): JsonLdNode {
  const { rating } = options;
  if (
    rating !== undefined &&
    (!Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING)
  ) {
    throw new Error(
      `JSON-LD rating must be a whole number ${MIN_RATING}–${MAX_RATING}, got ${rating}.`,
    );
  }
  return compact({
    '@type': 'Review',
    '@id': entityId(options.path, 'review'),
    itemReviewed: ref(options.itemReviewed),
    author: compact({
      '@type': 'Person',
      name: requireText(options.authorName, 'review author'),
      jobTitle: options.authorRole,
    }),
    reviewBody: requireText(options.quote, 'review text'),
    inLanguage: options.language,
    reviewRating:
      rating === undefined
        ? undefined
        : {
            '@type': 'Rating',
            ratingValue: rating,
            bestRating: MAX_RATING,
            worstRating: MIN_RATING,
          },
    datePublished: options.datePublished === undefined ? undefined : isoDate(options.datePublished),
  });
}

// ---------------------------------------------------------------------------------------------
// Graph assembly
// ---------------------------------------------------------------------------------------------

function isReferenceOnly(value: JsonLdNode): boolean {
  const keys = Object.keys(value);
  return keys.length === 1 && keys[0] === '@id';
}

function collectReferences(value: JsonLdValue | undefined, found: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectReferences(item, found);
  } else if (typeof value === 'object') {
    const id = value['@id'];
    if (isReferenceOnly(value) && id !== undefined) found.add(id);
    for (const child of Object.values(value)) collectReferences(child, found);
  }
}

/**
 * Wraps nodes in one `@graph`. Throws on a duplicate `@id` and on any `{ "@id" }` reference that
 * no node in the graph defines, since one graph per page means nothing else can resolve it.
 */
export function createGraph(nodes: readonly JsonLdNode[]): JsonLdGraph {
  const defined = new Set<string>();
  for (const node of nodes) {
    const id = node['@id'];
    if (id === undefined) throw new Error('Every top-level JSON-LD node needs an @id.');
    if (defined.has(id)) throw new Error(`Duplicate JSON-LD @id: ${id}`);
    defined.add(id);
  }

  const referenced = new Set<string>();
  for (const node of nodes) {
    for (const value of Object.values(node)) collectReferences(value, referenced);
  }
  const dangling = [...referenced].filter((id) => !defined.has(id));
  if (dangling.length > 0) {
    throw new Error(`JSON-LD references not defined in the graph: ${dangling.join(', ')}`);
  }

  return { '@context': 'https://schema.org', '@graph': [...nodes] };
}

/**
 * JSON for an inline `<script type="application/ld+json">`. `<`, `>` and `&` are escaped so text
 * such as `</script>` in a title cannot end the tag early; U+2028/2029 break old JS parsers.
 */
export function serializeJsonLd(graph: JsonLdGraph): string {
  return JSON.stringify(graph)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
