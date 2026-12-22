import { describe, expect, it } from 'vitest';

import { HOME_META } from '@/components/sections/hero';
import { site } from '@/data/site';
import { homeGraph, KNOWS_ABOUT } from '@/lib/seo/home-graph';
import { AREA_SERVED, SCHEMA_IDS, serializeJsonLd } from '@/lib/seo/schema';

describe('homeGraph', () => {
  const graph = homeGraph();
  const byType = (type: string) => graph['@graph'].find((node) => node['@type'] === type);

  it('has exactly WebSite, Person and ProfessionalService, each with its site-wide @id', () => {
    expect(graph['@graph'].map((node) => [node['@type'], node['@id']])).toEqual([
      ['WebSite', SCHEMA_IDS.website],
      ['Person', SCHEMA_IDS.person],
      ['ProfessionalService', SCHEMA_IDS.service],
    ]);
  });

  it('links the nodes by reference instead of repeating the person', () => {
    expect(byType('WebSite')?.publisher).toEqual({ '@id': SCHEMA_IDS.person });
    expect(byType('ProfessionalService')?.founder).toEqual({ '@id': SCHEMA_IDS.person });
  });

  it('describes the person from site.ts and the approved Home copy', () => {
    const node = byType('Person');
    expect(node).toMatchObject({
      name: site.name,
      jobTitle: site.jobTitle,
      url: `${site.url}/`,
      description: HOME_META.description,
      knowsAbout: [...KNOWS_ABOUT],
      sameAs: [site.social.linkedin, site.social.github, site.social.youtube],
    });
  });

  it('serves the markets from tech.md §12.2', () => {
    const areas = byType('ProfessionalService')?.areaServed;
    expect(Array.isArray(areas) ? areas.length : 0).toBe(AREA_SERVED.length);
  });

  it('serializes to JSON that cannot close a script tag', () => {
    const json = serializeJsonLd(graph);
    expect(json).not.toContain('<');
    expect(JSON.parse(json)['@graph']).toHaveLength(3);
  });
});
