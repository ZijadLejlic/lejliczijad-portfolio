// Pure rules behind the Services overview /services (P2.SRV.01, prd.md §7.4): copy, meta, the
// JSON-LD graph and the link rule. Kept out of the .astro files so unit tests cover them.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { SERVICES_PATH } from '@/components/sections/services';
import { site } from '@/data/site';
import { assertMeta, type PageMeta } from '@/layouts/lab';
import { servicePath } from '@/layouts/service';
import {
  breadcrumbList,
  createGraph,
  person,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export { SERVICES_PATH };

export const SERVICES_BREADCRUMBS: readonly BreadcrumbItem[] = [
  { name: 'Services', path: SERVICES_PATH },
];

export const SERVICES_INDEX_COPY = {
  eyebrow: 'What I do',
  title: 'Services',
  lead: 'Web apps and websites are my core work. Video, SEO and AI integration come with the same direct line to me: one person who plans, builds and answers your messages.',
  listLabel: 'All services',
  coreTitle: 'Core services',
  additionalTitle: 'Also offered',
  linkLabel: 'See what is included',
} as const;

export const SERVICES_INDEX_META: PageMeta = assertMeta(
  {
    title: `Web, Video, SEO and AI Services — ${site.name}`,
    description:
      'Custom web apps, business websites, promo and educational videos, SEO and AI integration from one freelance developer, Zijad Lejlić. See what is included.',
  },
  'SERVICES_INDEX_META',
);

/**
 * Path of a service's own page, or `null` while it has none. The detail pages arrive one by one
 * (P2.SRV.03–08), and a link to a missing page is a dead link, so a card links only when its
 * entry exists in the `services` collection. Every card keeps its `#slug` anchor either way.
 */
export function serviceDetailHref(
  slug: string,
  publishedSlugs: ReadonlySet<string>,
): string | null {
  return publishedSlugs.has(slug) ? servicePath(slug) : null;
}

export function servicesIndexGraph(): JsonLdGraph {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(SERVICES_BREADCRUMBS),
    webPage({
      type: 'CollectionPage',
      path: SERVICES_PATH,
      name: SERVICES_INDEX_META.title,
      description: SERVICES_INDEX_META.description,
      breadcrumb: true,
    }),
  ]);
}
