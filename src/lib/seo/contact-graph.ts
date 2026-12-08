// JSON-LD graph for /contact (P1.CONT.01, tech.md §12.2): WebSite + Person + BreadcrumbList and a
// ContactPage about the person. The description is the page's own meta description.

import { CONTACT_BREADCRUMBS, CONTACT_META } from '@/components/sections/contact';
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

export function contactGraph(): JsonLdGraph {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(CONTACT_BREADCRUMBS),
    webPage({
      type: 'ContactPage',
      path: CONTACT_PATH,
      name: CONTACT_META.title,
      description: CONTACT_META.description,
      breadcrumb: true,
      mainEntity: SCHEMA_IDS.person,
    }),
  ]);
}
