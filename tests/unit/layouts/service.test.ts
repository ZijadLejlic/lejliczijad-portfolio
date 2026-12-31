import { describe, expect, it } from 'vitest';

import {
  estimatePageExists,
  fromPriceLabel,
  pickVideos,
  serviceBreadcrumbs,
  serviceGraph,
  serviceLinks,
  serviceName,
  servicePath,
} from '@/layouts/service';

// Service page template rules (P2.SRV.02, prd.md §7.4).
describe('service paths', () => {
  it('builds the path and the breadcrumb trail', () => {
    expect(servicePath('web-app-development')).toBe('/services/web-app-development');
    expect(serviceBreadcrumbs('Web apps', 'web-app-development')).toEqual([
      { name: 'Services', path: '/services' },
      { name: 'Web apps', path: '/services/web-app-development' },
    ]);
  });

  it('names a service the way the Home section does', () => {
    expect(serviceName('web-app-development')).toBe('Web app development');
    expect(serviceName('seo')).toBe('SEO');
  });

  it('links a case study to the services that have a page', () => {
    expect(serviceLinks(['seo', 'ai-integration'], new Set(['seo']))).toEqual([
      { label: 'SEO', href: '/services/seo' },
      { label: 'AI integration' },
    ]);
  });

  it('links to the calculator only once its page file exists', () => {
    expect(estimatePageExists(['/src/pages/index.astro'])).toBe(false);
    expect(estimatePageExists(['/src/pages/estimate.astro'])).toBe(true);
    expect(estimatePageExists(['/src/pages/estimate/index.astro'])).toBe(true);
  });
});

describe('fromPriceLabel', () => {
  it('formats whole euros with a thousands separator', () => {
    expect(fromPriceLabel(4500)).toBe('Projects typically from €4,500');
    expect(fromPriceLabel(900)).toBe('Projects typically from €900');
  });

  it('names what the price is for on the two main services (P5.UP.09)', () => {
    expect(fromPriceLabel(6000, 'web-app-development')).toBe('Web apps from €6,000');
    expect(fromPriceLabel(2000, 'website-development')).toBe('Business websites from €2,000');
  });

  it('returns nothing when the service has no starting price', () => {
    expect(fromPriceLabel(undefined)).toBeUndefined();
  });

  it('rejects a price that is not a positive whole number', () => {
    expect(() => fromPriceLabel(0)).toThrow(/positive whole number/);
    expect(() => fromPriceLabel(12.5)).toThrow(/positive whole number/);
  });
});

describe('serviceGraph', () => {
  const graph = serviceGraph({
    slug: 'web-app-development',
    title: 'Web app development',
    summary: 'Demo summary.',
    faq: [
      { q: 'How long?', a: 'Weeks.' },
      { q: 'How much?', a: 'It depends.' },
    ],
  });
  const nodes = graph['@graph'];

  it('has the Service, FAQPage, breadcrumbs and the site nodes in one graph', () => {
    expect(nodes.map((n) => n['@type'])).toEqual(
      expect.arrayContaining([
        'WebSite',
        'Person',
        'BreadcrumbList',
        'WebPage',
        'Service',
        'FAQPage',
      ]),
    );
  });

  it('points the page at the service and the service at the person', () => {
    const page = nodes.find((n) => n['@type'] === 'WebPage');
    const service = nodes.find((n) => n['@type'] === 'Service');
    expect(page?.['mainEntity']).toEqual({ '@id': service?.['@id'] });
    expect(service?.['provider']).toBeDefined();
  });

  it('carries every visible FAQ question', () => {
    const faq = nodes.find((n) => n['@type'] === 'FAQPage');
    expect(faq?.['mainEntity']).toHaveLength(2);
  });
});

describe('pickVideos', () => {
  const all = [{ file: 'a.mp4' }, { file: 'b.mp4' }, { file: 'c.mp4' }];

  it('keeps the order of the service entry', () => {
    expect(pickVideos(all, ['c.mp4', 'a.mp4'])).toEqual([{ file: 'c.mp4' }, { file: 'a.mp4' }]);
    expect(pickVideos(all, [])).toEqual([]);
  });

  it('stops on a file no video has', () => {
    expect(() => pickVideos(all, ['gone.mp4'])).toThrow('Unknown video "gone.mp4"');
  });
});
