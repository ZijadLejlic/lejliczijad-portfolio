import { describe, expect, it } from 'vitest';

import { CONTACT_META } from '@/components/sections/contact';
import { contactGraph } from '@/lib/seo/contact-graph';
import { SCHEMA_IDS } from '@/lib/seo/schema';

describe('contactGraph', () => {
  const graph = contactGraph();
  const byType = (type: string) => graph['@graph'].find((node) => node['@type'] === type);

  it('has WebSite, Person, BreadcrumbList and ContactPage', () => {
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'ContactPage',
    ]);
  });

  it('describes /contact and points at the person and its breadcrumb', () => {
    expect(byType('ContactPage')).toMatchObject({
      '@id': 'https://lejliczijad.com/contact#webpage',
      url: 'https://lejliczijad.com/contact',
      description: CONTACT_META.description,
      mainEntity: { '@id': SCHEMA_IDS.person },
      breadcrumb: { '@id': 'https://lejliczijad.com/contact#breadcrumb' },
    });
  });

  it('lists Home then Contact in the breadcrumb', () => {
    const items = byType('BreadcrumbList')?.itemListElement as { name: string }[] | undefined;
    expect(items?.map((item) => item.name)).toEqual(['Home', 'Contact']);
  });
});
