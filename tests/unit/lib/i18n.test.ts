import { describe, expect, it } from 'vitest';

import {
  DEFAULT_LOCALE,
  ENABLED_LOCALES,
  hreflangAlternates,
  isLocale,
  localePath,
  splitLocale,
} from '@/lib/i18n';

describe('locale config', () => {
  it('is English only for now, with the default locale first', () => {
    expect(DEFAULT_LOCALE).toBe('en');
    expect(ENABLED_LOCALES).toEqual(['en']);
  });

  it('knows the prepared locales', () => {
    expect(['en', 'de', 'bs'].every(isLocale)).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale('toString')).toBe(false);
  });
});

describe('localePath / splitLocale', () => {
  it('adds no prefix for the default locale and one for the others', () => {
    expect(localePath('/work', 'en')).toBe('/work');
    expect(localePath('/work', 'de')).toBe('/de/work');
    expect(localePath('/', 'bs')).toBe('/bs');
  });

  it('round-trips through splitLocale', () => {
    expect(splitLocale('/de/work/avicena')).toEqual({ locale: 'de', path: '/work/avicena' });
    expect(splitLocale('/bs')).toEqual({ locale: 'bs', path: '/' });
    expect(splitLocale('/work')).toEqual({ locale: 'en', path: '/work' });
  });

  it('does not mistake a path that merely starts with a locale code for a prefix', () => {
    expect(splitLocale('/design')).toEqual({ locale: 'en', path: '/design' });
    expect(splitLocale('/bsx/y')).toEqual({ locale: 'en', path: '/bsx/y' });
  });
});

describe('hreflangAlternates', () => {
  it('emits only x-default for one locale', () => {
    expect(hreflangAlternates('/work')).toEqual([{ hreflang: 'x-default', path: '/work' }]);
  });

  it('emits all available locales plus x-default for several', () => {
    expect(hreflangAlternates('/', ['en', 'bs'])).toEqual([
      { hreflang: 'en', path: '/' },
      { hreflang: 'bs', path: '/bs' },
      { hreflang: 'x-default', path: '/' },
    ]);
  });

  it('treats a page available in one locale only as single-language', () => {
    expect(hreflangAlternates('/work', ['de'])).toEqual([{ hreflang: 'x-default', path: '/work' }]);
  });
});
