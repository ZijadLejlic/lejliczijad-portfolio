import { describe, expect, it } from 'vitest';

import {
  DEFAULT_LOCALE,
  ENABLED_LOCALES,
  hreflangAlternates,
  inLocale,
  isLocale,
  localHref,
  localLink,
  localePath,
  pageLocale,
  splitLocale,
  switchPath,
} from '@/lib/i18n';

describe('locale config', () => {
  it('publishes English and Bosnian, with the default locale first', () => {
    expect(DEFAULT_LOCALE).toBe('en');
    expect(ENABLED_LOCALES).toEqual(['en', 'bs']);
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

describe('pages in two languages (P5.UP.25)', () => {
  it('reads the locale from the request path, also as the build passes it', () => {
    expect(pageLocale('/bs')).toBe('bs');
    expect(pageLocale('/bs.html')).toBe('bs');
    expect(pageLocale('/bs/work/avicena.html')).toBe('bs');
    expect(pageLocale('/')).toBe('en');
    expect(pageLocale('/work')).toBe('en');
  });

  it('keeps a visitor in their language where the page exists in it', () => {
    expect(localHref('/work/avicena', 'bs')).toBe('/bs/work/avicena');
    expect(localHref('/work#videos', 'bs')).toBe('/bs/work#videos');
    expect(localHref('/about', 'bs')).toBe('/bs/about');
    expect(localHref('/faq', 'bs')).toBe('/faq');
    expect(localHref('/estimate#type=business', 'bs')).toBe('/bs/estimate#type=business');
    expect(localHref('/work', 'en')).toBe('/work');
    expect(localHref('https://cal.com/x', 'bs')).toBe('https://cal.com/x');
    expect(localHref('#selected-work', 'bs')).toBe('#selected-work');
  });

  it('marks links that lead to an English page, and only those', () => {
    expect(localLink({ label: 'Česta pitanja', href: '/faq' }, 'bs')).toEqual({
      label: 'Česta pitanja (EN)',
      href: '/faq',
      hreflang: 'en',
    });
    expect(localLink({ label: 'Radovi', href: '/work' }, 'bs')).toEqual({
      label: 'Radovi',
      href: '/bs/work',
    });
    expect(localLink({ label: 'About', href: '/about' }, 'en')).toEqual({
      label: 'About',
      href: '/about',
    });
  });

  it('switches to the same page, or to Home when it has no translation', () => {
    expect(switchPath('/work/avicena', 'bs')).toBe('/bs/work/avicena');
    expect(switchPath('/bs/work/avicena', 'en')).toBe('/work/avicena');
    expect(switchPath('/bs', 'en')).toBe('/');
    expect(switchPath('/about', 'bs')).toBe('/bs/about');
    expect(switchPath('/faq', 'bs')).toBe('/bs');
  });

  it('picks the text of the locale', () => {
    expect(inLocale('en', 'Work', 'Radovi')).toBe('Work');
    expect(inLocale('bs', 'Work', 'Radovi')).toBe('Radovi');
  });
});

describe('hreflangAlternates', () => {
  it('emits only x-default for a page that is only in English', () => {
    expect(hreflangAlternates('/faq')).toEqual([{ hreflang: 'x-default', path: '/faq' }]);
  });

  it('follows the translated pages by default, case studies included', () => {
    expect(hreflangAlternates('/work/avicena').map(({ path }) => path)).toEqual([
      '/work/avicena',
      '/bs/work/avicena',
      '/work/avicena',
    ]);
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
