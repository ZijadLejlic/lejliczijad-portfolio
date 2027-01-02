import { readFileSync } from 'node:fs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import type { CollectionEntry } from 'astro:content';
import { beforeAll, describe, expect, it } from 'vitest';

import Services from '@/components/sections/Services.astro';
import {
  HOME_SERVICES,
  homeServices,
  serviceHref,
  servicesPageExists,
} from '@/components/sections/services';
import { KNOWS_ABOUT } from '@/lib/seo/home-graph';

// Home Services section (P1.HOME.06, P5.UP.07): two main cards, four more, no dead links.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

describe('HOME_SERVICES', () => {
  it('starts the main services at the same price as their own pages (P5.UP.09)', () => {
    for (const service of HOME_SERVICES.filter((s) => s.tier === 'main')) {
      const page = readFileSync(`src/content/services/${service.slug}.mdx`, 'utf8');
      expect(page).toMatch(new RegExp(`^fromPrice: ${String(service.fromPrice)}\r?$`, 'mu'));
    }
  });

  it('lists the six services of prd.md §7.4: two core and four additional', () => {
    expect(HOME_SERVICES).toHaveLength(6);
    expect(HOME_SERVICES.filter((s) => s.tier === 'main').map((s) => s.slug)).toEqual([
      'web-app-development',
      'website-development',
    ]);
    expect(new Set(HOME_SERVICES.map((s) => s.slug)).size).toBe(6);
  });

  it('uses different project examples on Home and the services overview in both languages', () => {
    const en = homeServices('en').filter((service) => service.tier === 'main');
    const bs = homeServices('bs').filter((service) => service.tier === 'main');
    const slugs = en.flatMap((service) => [service.example?.slug, service.overviewExample?.slug]);
    expect(slugs).toEqual(['avicena', 'limont', 'promax-home', 'aligner']);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(bs.map((service) => service.overviewExample?.slug)).toEqual(
      en.map((service) => service.overviewExample?.slug),
    );
    expect(bs.map((service) => service.overviewExample?.label)).toEqual([
      'sistem za fakture firme Limont',
      'web stranica Avicena Aligner',
    ]);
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
  // Only the fields a main card reads; the real entries come from the projects collection.
  const image = { src: '/cover.webp', width: 1600, height: 900, format: 'webp' };
  const projects = ['avicena', 'promax-home'].map((slug) => ({
    slug,
    cover: image,
    coverAlt: `${slug} cover`,
  })) as unknown as CollectionEntry<'projects'>['data'][];

  it('renders two main cards with a price and the other four under "Also available"', async () => {
    const html = await container.renderToString(Services);
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(html.match(/<h3/g)).toHaveLength(6);
    expect(html.match(/data-service=/g)).toHaveLength(6);
    expect(html.match(/data-service-tier="main"/g)).toHaveLength(2);
    expect(html.match(/data-service-tier="additional"/g)).toHaveLength(4);
    expect(html).toContain('From €3,000');
    expect(html).toContain('From €1,250');
    expect(html).toContain('Also available');
    const hrefs = [...html.matchAll(/href="(\/services[^"]*)"/g)].map(([, href]) => href);
    expect(hrefs).toEqual([
      '/services/web-app-development',
      '/services/website-development',
      '/services/promo-videos',
      '/services/educational-videos',
      '/services/seo',
      '/services#ai-integration',
    ]);
    expect(html).toContain('data-fx-shield');
  });

  it('shows each main card with its published project', async () => {
    const html = await container.renderToString(Services, { props: { projects } });
    expect(html).toContain('href="/work/avicena"');
    expect(html).toContain('href="/work/promax-home"');
    expect(html).toContain(
      'alt="Avicena lab board with demo orders, due dates and urgent order alerts."',
    );
    expect(html).not.toContain('alt="avicena cover"');
    expect(html).toContain('alt="promax-home cover"');
  });

  it('gives each service its own decorative icon', async () => {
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
      expect(inner?.toLowerCase()).toContain(service.name.toLowerCase());
    });
  });
});
