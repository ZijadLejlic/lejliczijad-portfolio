// Pure rules behind the Services overview /services (P2.SRV.01, prd.md §7.4): copy, meta, the
// JSON-LD graph and the link rule. Kept out of the .astro files so unit tests cover them.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { SERVICES_PATH, type ServiceSlug } from '@/components/sections/services';
import { site } from '@/data/site';
import { assertMeta, type PageMeta } from '@/layouts/lab';
import { SERVICES_INDEX_META_BS } from '@/i18n/bs/services';
import { servicePath } from '@/layouts/service';
import { inLocale, localePath, type SiteLocale } from '@/lib/i18n';
import {
  breadcrumbList,
  createGraph,
  person,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export { SERVICES_PATH };

export const SERVICES_BREADCRUMBS: readonly BreadcrumbItem[] = servicesBreadcrumbs('en');

export function servicesBreadcrumbs(locale: SiteLocale): BreadcrumbItem[] {
  return [
    { name: inLocale(locale, 'Services', 'Usluge'), path: localePath(SERVICES_PATH, locale) },
  ];
}

export const SERVICES_INDEX_COPY = {
  title: 'Services',
  lead: 'I build custom software for your team and public websites for your customers. I can also help with video, technical SEO and AI features.',
  linkLabel: 'See what is included',
} as const;

export const SERVICES_INDEX_META: PageMeta = assertMeta(
  {
    title: `Web App and Website Development — ${site.name}`,
    description:
      'Custom web application and website development by Zijad Lejlić, plus promo and educational videos, technical SEO and AI integration for businesses.',
  },
  'SERVICES_INDEX_META',
);

export function servicesIndexMeta(locale: SiteLocale): PageMeta {
  return inLocale(
    locale,
    SERVICES_INDEX_META,
    assertMeta(SERVICES_INDEX_META_BS, 'SERVICES_INDEX_META_BS'),
  );
}

// What each service includes on the overview; Home only introduces the offer. The project shown
// with a main service comes from HOME_SERVICES; the overview uses a different published example.
export const SERVICE_OVERVIEWS: Record<ServiceSlug, string> = {
  'web-app-development':
    'I build internal business systems and customer-facing apps with user accounts, shared records and PDF exports.',
  'website-development':
    'I design and develop responsive landing pages and multi-page sites, including catalogs and inquiry forms.',
  'promo-videos': 'Short videos for campaigns and product launches, with motion graphics.',
  'educational-videos': 'A process or product explained with animation, captions or narration.',
  seo: 'Fixes for duplicate URLs, slow images, structured data and redirects.',
  'ai-integration': 'Chat over your documents or text drafting inside a web app.',
};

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

export function servicesIndexGraph(locale: SiteLocale = 'en'): JsonLdGraph {
  const meta = servicesIndexMeta(locale);
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(servicesBreadcrumbs(locale)),
    webPage({
      type: 'CollectionPage',
      path: localePath(SERVICES_PATH, locale),
      name: meta.title,
      description: meta.description,
      breadcrumb: true,
    }),
  ]);
}
