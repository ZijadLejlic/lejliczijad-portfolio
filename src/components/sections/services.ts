// Home Services section data and rules (P1.HOME.06, prd.md §7.1 and §7.4): four main services and
// two additional ones. The names match KNOWS_ABOUT in the Home JSON-LD (a test keeps them equal).
//
// Links: a card points at the service's own page, `/services/<slug>`, once that service has an entry
// in the `services` collection (P2.SRV.10), and at its card on the overview, `/services#<slug>`,
// until then. A link to a missing page is a dead link, so without the /services page file in
// `src/pages` (`servicesPageExists()`) the cards are plain.

import type { IconName } from '@/components/ui/icons';
import { servicePath } from '@/layouts/service';
import { pageExists } from '@/lib/seo/llms-txt';

export type ServiceSlug =
  | 'web-app-development'
  | 'website-development'
  | 'promo-videos'
  | 'educational-videos'
  | 'seo'
  | 'ai-integration';

export interface HomeService {
  slug: ServiceSlug;
  /** Same wording as the matching KNOWS_ABOUT entry. */
  name: string;
  /** What the client gets, in one or two plain sentences. No numbers or claims about results. */
  description: string;
  tier: 'main' | 'additional';
  /** Decorative; drawn by service-icons-controller.ts (P1.HOME.14). */
  icon: IconName;
}

export const SERVICES_COPY = {
  eyebrow: 'Services',
  title: 'What I can build for you',
  lead: 'Web apps and websites are my core work. Video and growth services come with the same direct line to me.',
  mainLabel: 'Core service',
  additionalLabel: 'Also offered',
  linkLabel: 'Learn more',
} as const;

export const SERVICES_PATH = '/services';

export const HOME_SERVICES: readonly HomeService[] = [
  {
    slug: 'web-app-development',
    name: 'Web application development',
    description:
      'Custom web apps built around how your team works, from the first sketch to launch and support.',
    tier: 'main',
    icon: 'panels-top-left',
  },
  {
    slug: 'website-development',
    name: 'Website development',
    description:
      'Fast, accessible business websites that are easy to find and easy to update, with a CMS when you need one.',
    tier: 'main',
    icon: 'globe',
  },
  {
    slug: 'promo-videos',
    name: 'Promo videos',
    description:
      'Short promo videos and reels that show your product or business in action, ready for your site and social channels.',
    tier: 'main',
    icon: 'circle-play',
  },
  {
    slug: 'educational-videos',
    name: 'Educational videos',
    description:
      'Clear tutorial and training videos that help your customers and staff learn your product.',
    tier: 'main',
    icon: 'graduation-cap',
  },
  {
    slug: 'seo',
    name: 'Search engine optimization',
    description:
      'Technical SEO for speed, structure and redirects, so search engines can find your pages.',
    tier: 'additional',
    icon: 'search-check',
  },
  {
    slug: 'ai-integration',
    name: 'AI integration',
    description:
      'Practical AI features added to your existing product or workflow, where they save real work.',
    tier: 'additional',
    icon: 'sparkle',
  },
];

/** True once the /services page file exists (route files from `import.meta.glob`). */
export function servicesPageExists(routeFiles: readonly string[]): boolean {
  return pageExists(SERVICES_PATH, routeFiles);
}

/**
 * The service's own page if it is published, else its anchor on the overview page, or `null` while
 * the overview does not exist.
 */
export function serviceHref(
  slug: ServiceSlug,
  linked: boolean,
  publishedSlugs: ReadonlySet<string>,
): string | null {
  if (!linked) return null;
  return publishedSlugs.has(slug) ? servicePath(slug) : `${SERVICES_PATH}#${slug}`;
}
