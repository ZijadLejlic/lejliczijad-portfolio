// JSON-LD graph for /contact (P1.CONT.01, tech.md §12.2): WebSite + Person + BreadcrumbList and a
// ContactPage about the person. The description is the page's own meta description.

import { contactBreadcrumbs, contactMeta } from '@/components/sections/contact';
import { localePath, type SiteLocale } from '@/lib/i18n';
import {
  breadcrumbList,
  createGraph,
  person,
  SCHEMA_IDS,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const CONTACT_PATH = '/contact';

export function contactGraph(locale: SiteLocale = 'en'): JsonLdGraph {
  const meta = contactMeta(locale);
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(contactBreadcrumbs(locale)),
    webPage({
      type: 'ContactPage',
      path: localePath(CONTACT_PATH, locale),
      name: meta.title,
      description: meta.description,
      breadcrumb: true,
      mainEntity: SCHEMA_IDS.person,
    }),
  ]);
}
