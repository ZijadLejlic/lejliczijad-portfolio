// JSON-LD graph for the Home page (P1.HOME.12, tech.md §12.2): WebSite + Person +
// ProfessionalService in one `@graph`. Home has no breadcrumbs (prd.md §7), so no BreadcrumbList.
// Descriptions reuse the approved Home meta description, so the copy lives in one place.

import { HOME_META } from '@/components/sections/hero';
import {
  createGraph,
  person,
  professionalService,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

/** The six services from prd.md §7.4; nothing here is a claim beyond what the site offers. */
export const KNOWS_ABOUT = [
  'Web application development',
  'Website development',
  'Promo videos',
  'Educational videos',
  'Search engine optimization',
  'AI integration',
] as const;

export function homeGraph(): JsonLdGraph {
  return createGraph([
    webSite({ description: HOME_META.description }),
    person({ description: HOME_META.description, knowsAbout: [...KNOWS_ABOUT] }),
    professionalService({ description: HOME_META.description }),
  ]);
}
