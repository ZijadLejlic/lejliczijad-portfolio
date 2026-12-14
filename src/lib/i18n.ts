// i18n structure (P1.SEO.07, tech.md §12.1). The site is English only today; this module is the one
// place that knows which locales exist, so adding German or Bosnian is a config change, not a
// refactor. Pure and free of `@/` imports because astro.config.ts imports it too.
//
// To publish a new locale (e.g. `de`):
//   1. Add `'de'` to ENABLED_LOCALES below.
//   2. Put its pages under `src/pages/de/` (the default locale has no URL prefix).
//   3. Translate the content. Nothing else changes: hreflang, `og:locale` and `<html lang>` follow.

export const DEFAULT_LOCALE = 'en';

/** Everything the site is prepared for, with the values each locale needs in the document head. */
export const LOCALE_META = {
  en: { hreflang: 'en', ogLocale: 'en_US', label: 'English' },
  de: { hreflang: 'de', ogLocale: 'de_DE', label: 'Deutsch' },
  bs: { hreflang: 'bs', ogLocale: 'bs_BA', label: 'Bosanski' },
} as const;

export type Locale = keyof typeof LOCALE_META;

/** Locales with a published version of the site. The default locale must come first. */
export const ENABLED_LOCALES: readonly Locale[] = ['en'];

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

export interface HreflangAlternate {
  /** A `hreflang` value: a language code or `x-default`. */
  hreflang: string;
  /** Path of that version of the page. */
  path: string;
}

/**
 * hreflang entries for one page, given its locale-free path. With a single language there is nothing
 * to alternate between, so only `x-default` is emitted (prd P1.SEO.07). From two languages up every
 * one gets an entry, including the current page (Google requires the self-reference), and
 * `x-default` points at the default locale. `available` is for a page that exists in only some of
 * the enabled locales.
 */
export function hreflangAlternates(
  path: string,
  available: readonly Locale[] = ENABLED_LOCALES,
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
