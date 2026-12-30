import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import Services from '@/components/sections/Services.astro';
import { HOME_SERVICES, serviceHref, servicesPageExists } from '@/components/sections/services';
import { KNOWS_ABOUT } from '@/lib/seo/home-graph';

// Home Services section (P1.HOME.06): six services, no dead links.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

describe('HOME_SERVICES', () => {
  it('lists the six services of prd.md §7.4: two core and four additional', () => {
    expect(HOME_SERVICES).toHaveLength(6);
    expect(HOME_SERVICES.filter((s) => s.tier === 'main').map((s) => s.slug)).toEqual([
      'web-app-development',
      'website-development',
    ]);
    expect(new Set(HOME_SERVICES.map((s) => s.slug)).size).toBe(6);
  });

  it('uses the same names as the Home JSON-LD knowsAbout', () => {
    expect(HOME_SERVICES.map((s) => s.name)).toEqual([...KNOWS_ABOUT]);
  });

  it('has a description for each service', () => {
    for (const service of HOME_SERVICES) expect(service.description.length).toBeGreaterThan(20);
  });
});

describe('links', () => {
  it('only link once the /services page file exists', () => {
    expect(servicesPageExists(['/src/pages/index.astro'])).toBe(false);
    expect(servicesPageExists(['/src/pages/services/index.astro'])).toBe(true);
    expect(servicesPageExists(['/src/pages/services.astro'])).toBe(true);
  });

  it('points at the own page, else the anchor on /services, or nowhere', () => {
    const published = new Set(['seo']);
    expect(serviceHref('seo', true, published)).toBe('/services/seo');
    expect(serviceHref('promo-videos', true, published)).toBe('/services#promo-videos');
    expect(serviceHref('seo', false, published)).toBeNull();
  });
});

describe('Services', () => {
  it('renders an h2, six disclosures with h3 names, each with a link', async () => {
    const html = await container.renderToString(Services);
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(html.match(/<h3/g)).toHaveLength(6);
    expect(html.match(/data-service=/g)).toHaveLength(6);
    const hrefs = [...html.matchAll(/href="(\/services[^"]*)"/g)].map(([, href]) => href);
    expect(hrefs).toEqual([
      '/services/web-app-development',
      '/services/website-development',
      '/services#promo-videos',
      '/services#educational-videos',
      '/services/seo',
      '/services#ai-integration',
    ]);
    expect(html.match(/<details/g)).toHaveLength(6);
    expect(html.match(/data-service-tier="main"/g)).toHaveLength(2);
    expect(html.match(/data-service-tier="additional"/g)).toHaveLength(4);
    expect(html).toContain('Core services');
    expect(html).toContain('Additional services');
    expect(html.slice(html.indexOf('<ul'), html.indexOf('</ul>'))).toContain('data-fx-shield');
  });

  it('gives each row its own decorative icon', async () => {
    const html = await container.renderToString(Services);
    const icons = [...html.matchAll(/<svg[^>]*data-draw-icon[^>]*>/g)].map(([tag]) => tag);
    expect(icons).toHaveLength(HOME_SERVICES.length);
    expect(new Set(HOME_SERVICES.map((s) => s.icon)).size).toBe(HOME_SERVICES.length);
    for (const tag of icons) expect(tag).toContain('aria-hidden="true"');
  });

  it('names the service in the text of each link, not only in an aria-label', async () => {
    const html = await container.renderToString(Services);
    const links = [...html.matchAll(/<a[^>]*href="\/services[#/][^>]*>([\s\S]*?)<\/a>/g)];
    expect(links).toHaveLength(HOME_SERVICES.length);
    HOME_SERVICES.forEach((service, i) => {
      const [tag, inner] = links[i] ?? [];
      expect(tag).not.toContain('aria-label');
      expect(inner).toContain('View service details');
      expect(inner).toContain(` about ${service.name}</span>`);
    });
  });
});
