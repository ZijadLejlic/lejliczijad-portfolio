import { HOME_SERVICES } from '@/components/sections/services';
import { describe, expect, it } from 'vitest';

import {
  SERVICES_INDEX_META,
  SERVICE_OVERVIEWS,
  serviceDetailHref,
  servicesIndexGraph,
} from '@/layouts/services-index';

describe('services overview', () => {
  it('has meta that fits the SEO limits', () => {
    expect(SERVICES_INDEX_META.title.length).toBeLessThanOrEqual(60);
    expect(SERVICES_INDEX_META.description.length).toBeGreaterThanOrEqual(140);
  });

  it('links to a service page only when that page exists', () => {
    expect(serviceDetailHref('seo', new Set())).toBeNull();
    expect(serviceDetailHref('seo', new Set(['seo']))).toBe('/services/seo');
  });

  it('expands on rather than duplicates Home copy', () => {
    for (const service of HOME_SERVICES) {
      expect(SERVICE_OVERVIEWS[service.slug]).not.toContain(service.description);
    }
  });

  it('describes the page as a CollectionPage with a breadcrumb', () => {
    const json = JSON.stringify(servicesIndexGraph());
    expect(json).toContain('CollectionPage');
    expect(json).toContain('BreadcrumbList');
  });
});
