import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  countError,
  estimateGraph,
  estimateOutcome,
  estimateRequest,
  estimateSummary,
  parseEstimateHash,
  resultText,
  stepProgress,
} from '@/components/sections/estimator';
import { primaryNav } from '@/data/nav';
import { ABOUT_META_BS } from '@/i18n/bs/about';
import { ESTIMATE_META_BS } from '@/i18n/bs/estimate';
import { PROCESS_META_BS } from '@/i18n/bs/process';
import { SERVICE_DETAILS_BS } from '@/i18n/bs/service-details';
import { aboutGraph } from '@/layouts/about';
import { processGraph } from '@/layouts/process';
import { serviceGraph, fromPriceLabel } from '@/layouts/service';
import { assertMeta } from '@/layouts/lab';
import { localesFor, localHref, localLink, switchPath } from '@/lib/i18n';
import { buildSeoMeta } from '@/lib/seo/meta';
import { defaultOgImage } from '@/lib/seo/og';
import { isSitemapPage, sourceCandidates } from '@/lib/seo/sitemap';

const paths = [
  '/about',
  '/process',
  '/estimate',
  ...Object.keys(SERVICE_DETAILS_BS).map((slug) => `/services/${slug}`),
];
const siteUrl = 'https://lejliczijad.com';

describe('ADR-036 translated routes', () => {
  it('covers all five existing service entries and no unpublished service', () => {
    const entries = readdirSync('src/content/services')
      .filter((name) => name.endsWith('.mdx'))
      .map((name) => name.replace(/\.mdx$/, ''))
      .sort();
    expect(Object.keys(SERVICE_DETAILS_BS).sort()).toEqual(entries);
    expect(localesFor('/services/ai-integration')).toEqual(['en']);
  });
  it.each(paths)('keeps self-canonical, reciprocal alternates, OG and sitemap for %s', (path) => {
    for (const locale of ['en', 'bs'] as const) {
      const current = localHref(path, locale);
      const image = defaultOgImage(current, 'Title');
      const seo = buildSeoMeta({
        path: current,
        title: 'Title',
        description: 'Description',
        envRobots: 'index,follow,max-image-preview:large',
        image,
      });
      expect(seo.links.find((link) => link.rel === 'canonical')?.href).toBe(siteUrl + current);
      expect(
        seo.links
          .filter((link) => link.rel === 'alternate')
          .map((link) => [link.hreflang, link.href]),
      ).toEqual([
        ['en', siteUrl + path],
        ['bs', siteUrl + '/bs' + path],
        ['x-default', siteUrl + path],
      ]);
      expect(seo.meta.find((tag) => tag.property === 'og:locale')?.content).toBe(
        locale === 'bs' ? 'bs_BA' : 'en_US',
      );
      expect(image.src).toBe(`/og${current}.png`);
      expect(isSitemapPage(siteUrl + current, false)).toBe(true);
      expect(switchPath(current, locale === 'bs' ? 'en' : 'bs')).toBe(
        localHref(path, locale === 'bs' ? 'en' : 'bs'),
      );
    }
  });
  it('keeps translated navigation and explicit English fallback', () => {
    expect(primaryNav('bs').map(({ href }) => href)).toEqual([
      '/bs/work',
      '/bs/services',
      '/bs/about',
      '/bs/process',
      '/bs/estimate',
    ]);
    expect(localHref('/estimate#type=web-app&step=scope', 'bs')).toBe(
      '/bs/estimate#type=web-app&step=scope',
    );
    expect(localLink({ href: '/faq', label: 'Česta pitanja' }, 'bs')).toEqual({
      href: '/faq',
      label: 'Česta pitanja (EN)',
      hreflang: 'en',
    });
    expect(sourceCandidates('/bs/services/seo')).toContain('src/pages/bs/services/[slug].astro');
    expect(sourceCandidates('/bs/services/seo')).toContain('src/content/services/seo.mdx');
  });
  it('checks every new localized title and description against the SEO budgets', () => {
    for (const meta of [
      ABOUT_META_BS,
      PROCESS_META_BS,
      ESTIMATE_META_BS,
      ...Object.values(SERVICE_DETAILS_BS).map((service) => service.seo),
    ]) {
      expect(() => assertMeta(meta, meta.title)).not.toThrow();
    }
  });
  it('uses localized URL and breadcrumb in each graph, with stable Person identity', () => {
    const graphs = [
      [
        '/bs/about',
        aboutGraph('/bs/about', ABOUT_META_BS, [{ name: 'O meni', path: '/bs/about' }]),
      ],
      [
        '/bs/process',
        processGraph('/bs/process', PROCESS_META_BS, [{ name: 'Proces', path: '/bs/process' }]),
      ],
      [
        '/bs/estimate',
        estimateGraph('/bs/estimate', ESTIMATE_META_BS, [
          { name: 'Procjena cijene', path: '/bs/estimate' },
        ]),
      ],
      ...Object.entries(SERVICE_DETAILS_BS).map(
        ([slug, detail]) =>
          [`/bs/services/${slug}`, serviceGraph({ slug, ...detail }, 'bs')] as const,
      ),
    ] as const;
    for (const [path, graph] of graphs) {
      expect(
        graph['@graph'].find((node) => node['@id'] === siteUrl + path + '#webpage'),
      ).toBeDefined();
      expect(
        graph['@graph'].find((node) => node['@id'] === siteUrl + path + '#breadcrumb'),
      ).toBeDefined();
      expect(graph['@graph'].find((node) => node['@type'] === 'Person')?.['@id']).toBe(
        siteUrl + '/#person',
      );
    }
  });
  it('shows the approved starting price without changing the value', () => {
    expect(fromPriceLabel(3000, 'web-app-development', 'bs')).toBe('Web aplikacije od 3.000 €');
    expect(fromPriceLabel(1250, 'website-development', 'bs')).toBe(
      'Poslovne web stranice od 1.250 €',
    );
  });
});

describe('localized estimate', () => {
  it('uses the same request while translating progress, validation, summary and result', () => {
    const state = parseEstimateHash('#type=web-app&roles=3&features=auth&step=result');
    expect(estimateRequest(state.draft)).toMatchObject({
      type: 'web-app',
      roles: 3,
      features: ['auth'],
    });
    expect(stepProgress(state, 'bs').text).toBe('Korak 5 od 5');
    expect(countError('roles', 'bs')).toBe('Unesite cijeli broj od 1 do 20.');
    expect(estimateSummary(state.draft, 'bs')).toEqual([
      'Web aplikacija po mjeri (MVP)',
      '3 vrste korisnika',
      'Korisnički računi',
      'Standardni rok',
    ]);
    expect(
      resultText(
        { kind: 'range', priceLow: 3000, priceHigh: 4500, weeksLow: 2, weeksHigh: 4 },
        'bs',
      ),
    ).toEqual({ price: '3.000 € – 4.500 €', detail: '2–4 sedmice' });
    expect(estimateOutcome(429, {}, 'bs')).toEqual({
      ok: false,
      message: 'Previše procjena u kratkom vremenu. Sačekajte minutu i pokušajte ponovo.',
    });
  });
});
