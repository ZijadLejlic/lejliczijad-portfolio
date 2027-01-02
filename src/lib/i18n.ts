// i18n structure (P1.SEO.07, P5.UP.25, tech.md §12.1): the one place that knows which locales exist
// and which pages each has. English is the whole site; Bosnian (`/bs`) is Home, Services, Work, the
// case studies, Contact, About, Process, Estimate and five service details (ADR-034/036).
// Pure and free of `@/` imports because astro.config.ts imports it too. The Bosnian texts are in
// src/i18n/bs and in `bs.mdx` next to each project.
//
// To translate one more page: add its path to TRANSLATED_PAGES and its file under `src/pages/bs/`.
// hreflang, the language switch, `og:locale`, `<html lang>` and links to the page follow.

export const DEFAULT_LOCALE = 'en';

/** Everything the site is prepared for, with the values each locale needs in the document head. */
export const LOCALE_META = {
  en: { hreflang: 'en', ogLocale: 'en_US', label: 'English' },
  de: { hreflang: 'de', ogLocale: 'de_DE', label: 'Deutsch' },
  bs: { hreflang: 'bs', ogLocale: 'bs_BA', label: 'Bosanski' },
} as const;

export type Locale = keyof typeof LOCALE_META;

/** Locales with a published version of the site. The default locale must come first. */
export const ENABLED_LOCALES = ['en', 'bs'] as const satisfies readonly Locale[];

/** A locale visitors can read the site in. */
export type SiteLocale = (typeof ENABLED_LOCALES)[number];

/** Pages that exist in every enabled locale, as locale-free paths. */
export const TRANSLATED_PAGES: readonly string[] = [
  '/',
  '/work',
  '/services',
  '/contact',
  '/about',
  '/process',
  '/estimate',
  '/services/web-app-development',
  '/services/website-development',
  '/services/promo-videos',
  '/services/educational-videos',
  '/services/seo',
];
/** Every case study is translated: a project without its `bs.mdx` fails the build. */
const TRANSLATED_CASE_STUDY = /^\/work\/[^/]+$/;

/** The locales the page at `path` (locale-free) exists in. */
export function localesFor(path: string): readonly SiteLocale[] {
  return TRANSLATED_PAGES.includes(path) || TRANSLATED_CASE_STUDY.test(path)
    ? ENABLED_LOCALES
    : [DEFAULT_LOCALE];
}

/** Value of the `hreflang` fallback entry: where users with no matching locale are sent. */
export const X_DEFAULT = 'x-default';

const PREFIXED_LOCALES = (Object.keys(LOCALE_META) as Locale[]).filter(
  (locale) => locale !== DEFAULT_LOCALE,
);

export function isLocale(value: string): value is Locale {
  return Object.hasOwn(LOCALE_META, value);
}

/** Splits `/de/work` into `{ locale: 'de', path: '/work' }`. A path without a prefix is the default. */
export function splitLocale(path: string): { locale: Locale; path: string } {
  for (const locale of PREFIXED_LOCALES) {
    const prefix = `/${locale}`;
    if (path === prefix) return { locale, path: '/' };
    if (path.startsWith(`${prefix}/`)) return { locale, path: path.slice(prefix.length) };
  }
  return { locale: DEFAULT_LOCALE, path };
}

/** The path of `path` (given without any locale prefix) in `locale`. The default locale has no prefix. */
export function localePath(path: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) return path;
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

/**
 * The locale of the page being rendered, from its request path. With `build.format: 'file'` the
 * build-time path of `/bs` arrives as `/bs.html`.
 */
export function pageLocale(pathname: string): SiteLocale {
  return splitLocale(pathname.replace(/\.html$/, '')).locale === 'bs' ? 'bs' : DEFAULT_LOCALE;
}

/**
 * Where a link written for the English site leads from a page in `locale`: the same page in that
 * locale, or the English page while there is no translation. Fragments and external links survive.
 */
export function localHref(href: string, locale: SiteLocale): string {
  const [, path = '', rest = ''] = /^(\/[^?#]*)(.*)$/.exec(href) ?? [];
  if (path === '' || !localesFor(path).includes(locale)) return href;
  return `${localePath(path, locale)}${rest}`;
}

/** Props of a link to a page of the site, written with its English path. */
export interface LocalLink {
  label: string;
  href: string;
  /** Set when the page is only in English, unlike the page the link is on. */
  hreflang?: 'en';
}

/** Like `localHref()`, and says so in the label when the link leaves the visitor's language. */
export function localLink(
  { label, href }: { label: string; href: string },
  locale: SiteLocale,
): LocalLink {
  const target = localHref(href, locale);
  const englishOnly = locale !== DEFAULT_LOCALE && href.startsWith('/') && target === href;
  return englishOnly ? { label: `${label} (EN)`, href, hreflang: 'en' } : { label, href: target };
}

/**
 * The page at `pathname` in `locale`, for the language switch. A page without a translation leads
 * to the home page of that locale.
 */
export function switchPath(pathname: string, locale: SiteLocale): string {
  const { path } = splitLocale(pathname);
  return localePath(localesFor(path).includes(locale) ? path : '/', locale);
}

export interface HreflangAlternate {
  /** A `hreflang` value: a language code or `x-default`. */
  hreflang: string;
  /** Path of that version of the page. */
  path: string;
}

/**
 * hreflang entries for one page, given its locale-free path. A page in one language has nothing to
 * alternate with, so it gets only `x-default` (prd P1.SEO.07). From two languages up every
 * one gets an entry, including the current page (Google requires the self-reference), and
 * `x-default` points at the default locale. `available` comes from TRANSLATED_PAGES.
 */
export function hreflangAlternates(
  path: string,
  available: readonly Locale[] = localesFor(path),
): HreflangAlternate[] {
  const fallback: HreflangAlternate = {
    hreflang: X_DEFAULT,
    path: localePath(path, DEFAULT_LOCALE),
  };
  if (available.length < 2) return [fallback];
  return [
    ...available.map((locale) => ({
      hreflang: LOCALE_META[locale].hreflang,
      path: localePath(path, locale),
    })),
    fallback,
  ];
}

/** The same shape as `T` with every text free to differ: what a translation of `T` must provide. */
export type Translation<T> = T extends string
  ? string
  : T extends number | boolean | null | undefined
    ? T
    : T extends readonly (infer Item)[]
      ? readonly Translation<Item>[]
      : { readonly [Key in keyof T]: Translation<T[Key]> };

/**
 * The text of a page in `locale`. Both languages are passed together, so a text without its
 * translation does not type-check.
 */
export function inLocale<const T>(locale: SiteLocale, en: T, bs: Translation<T>): Translation<T> {
  // T has the shape of its own translation; TypeScript cannot see that through a generic type.
  return locale === 'bs' ? bs : (en as Translation<T>);
}

/** Browser only: the locale of the page on screen, which the client router keeps in `<html lang>`. */
export function documentLocale(): SiteLocale {
  return document.documentElement.lang === LOCALE_META.bs.hreflang ? 'bs' : DEFAULT_LOCALE;
}
