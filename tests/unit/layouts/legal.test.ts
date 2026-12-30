import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  formatLegalDate,
  IMPRESSUM_META,
  IMPRESSUM_UPDATED,
  impressumGraph,
  PRIVACY_META,
  PRIVACY_PROCESSORS,
  PRIVACY_UPDATED,
  privacyGraph,
  TERMS_META,
  TERMS_UPDATED,
  termsGraph,
} from '@/layouts/legal';
import { SCHEMA_IDS } from '@/lib/seo/schema';

describe('formatLegalDate', () => {
  it('formats a YYYY-MM-DD date in US English', () => {
    expect(formatLegalDate('2026-12-12')).toBe('December 12, 2026');
    expect(formatLegalDate('2027-01-05')).toBe('January 5, 2027');
  });

  it.each(['2026-13-01', '2026-02-30', '12/12/2026', '2026-12-1', ''])('rejects %j', (date) => {
    expect(() => formatLegalDate(date)).toThrow(/Invalid legal page date/);
  });

  it('keeps the policy date valid', () => {
    expect(() => formatLegalDate(PRIVACY_UPDATED)).not.toThrow();
    expect(() => formatLegalDate(TERMS_UPDATED)).not.toThrow();
    expect(() => formatLegalDate(IMPRESSUM_UPDATED)).not.toThrow();
  });
});

describe('PRIVACY_META', () => {
  it('fits tech.md §12.1', () => {
    expect(PRIVACY_META.title.length).toBeLessThanOrEqual(60);
    expect(PRIVACY_META.description.length).toBeGreaterThanOrEqual(140);
    expect(PRIVACY_META.description.length).toBeLessThanOrEqual(160);
  });
});

describe('PRIVACY_PROCESSORS', () => {
  // tech.md §15 is the list of third parties; the policy must name every one of them.
  const thirdParties = readFileSync('tech.md', 'utf8').split('## 15.')[1]?.split('\n## ')[0] ?? '';

  it.each([
    ['Cloudflare', 'cloudflare'],
    ['Umami', 'umami'],
    ['Resend', 'resend'],
    ['Hostinger', 'hostinger'],
    ['Cal.com', 'cal'],
    ['YouTube', 'google'],
  ])('covers %s from tech.md §15', (service, id) => {
    expect(thirdParties).toContain(service);
    expect(PRIVACY_PROCESSORS.map((p) => p.id)).toContain(id);
  });

  it('links each provider policy over https and has unique ids', () => {
    const ids = PRIVACY_PROCESSORS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const processor of PRIVACY_PROCESSORS) {
      expect(new URL(processor.policyUrl).protocol).toBe('https:');
      expect(processor.purpose).not.toBe('');
      expect(processor.data).not.toBe('');
    }
  });
});

describe('privacyGraph', () => {
  const graph = privacyGraph();

  it('has WebSite, Person, BreadcrumbList and a WebPage with the change date', () => {
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'WebPage',
    ]);
    expect(graph['@graph'][3]).toMatchObject({
      '@id': 'https://lejliczijad.com/privacy#webpage',
      url: 'https://lejliczijad.com/privacy',
      description: PRIVACY_META.description,
      dateModified: PRIVACY_UPDATED,
      isPartOf: { '@id': SCHEMA_IDS.website },
      breadcrumb: { '@id': 'https://lejliczijad.com/privacy#breadcrumb' },
    });
  });
});

describe('TERMS_META', () => {
  it('fits tech.md §12.1', () => {
    expect(TERMS_META.title.length).toBeLessThanOrEqual(60);
    expect(TERMS_META.description.length).toBeGreaterThanOrEqual(140);
    expect(TERMS_META.description.length).toBeLessThanOrEqual(160);
  });
});

describe('termsGraph', () => {
  it('has a WebPage for /terms with the change date', () => {
    const graph = termsGraph();
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'WebPage',
    ]);
    expect(graph['@graph'][3]).toMatchObject({
      '@id': 'https://lejliczijad.com/terms#webpage',
      url: 'https://lejliczijad.com/terms',
      dateModified: TERMS_UPDATED,
      breadcrumb: { '@id': 'https://lejliczijad.com/terms#breadcrumb' },
    });
  });
});

describe('Impressum', () => {
  it('fits tech.md §12.1', () => {
    expect(IMPRESSUM_META.title.length).toBeLessThanOrEqual(60);
    expect(IMPRESSUM_META.description.length).toBeGreaterThanOrEqual(140);
    expect(IMPRESSUM_META.description.length).toBeLessThanOrEqual(160);
  });

  it('has a WebPage for /impressum with the change date', () => {
    expect(impressumGraph()['@graph'][3]).toMatchObject({
      '@id': 'https://lejliczijad.com/impressum#webpage',
      url: 'https://lejliczijad.com/impressum',
      dateModified: IMPRESSUM_UPDATED,
    });
  });
});
