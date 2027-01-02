// Home Services section data and rules (P1.HOME.06, prd.md §7.1 and §7.4): two main services and
// four additional ones. The names match KNOWS_ABOUT in the Home JSON-LD (a test keeps them equal).
//
// Links: a card points at the service's own page, `/services/<slug>`, once that service has an entry
// in the `services` collection (P2.SRV.10), and at its card on the overview, `/services#<slug>`,
// until then. A link to a missing page is a dead link, so without the /services page file in
// `src/pages` (`servicesPageExists()`) the cards are plain.

import type { IconName } from '@/components/ui/icons';
import { SERVICE_TEXTS_BS } from '@/i18n/bs/services';
import { servicePath } from '@/layouts/service';
import { inLocale, type SiteLocale } from '@/lib/i18n';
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
  /** Starting price in whole euros, shown on the two main cards (P5.UP.07). */
  fromPrice?: number;
  /** The published project shown on a main card. */
  example?: { slug: string; label: string };
  /** A different published project on the full services overview. */
  overviewExample?: { slug: string; label: string };
}

export const SERVICES_COPY = {
  eyebrow: 'Services',
  title: 'What I can build for you',
  alsoLabel: 'Also available',
  exampleLabel: 'Example:',
  linkLabel: 'View service details',
} as const;

export const SERVICES_PATH = '/services';

export const HOME_SERVICES: readonly HomeService[] = [
  {
    slug: 'web-app-development',
    name: 'Web application development',
    description: 'Manage orders, inventory, invoices and bookings in one place.',
    tier: 'main',
    icon: 'panels-top-left',
    fromPrice: 3000,
    example: { slug: 'avicena', label: 'Avicena clinic system' },
    overviewExample: { slug: 'limont', label: 'Limont invoicing system' },
  },
  {
    slug: 'website-development',
    name: 'Website development',
    description: 'Show your products and services and give customers a way to get in touch.',
    tier: 'main',
    icon: 'globe',
    fromPrice: 1250,
    example: { slug: 'promax-home', label: 'Promax Home website' },
    overviewExample: { slug: 'aligner', label: 'Avicena Aligner website' },
  },
  {
    slug: 'promo-videos',
    name: 'Promo videos',
    description: 'Product demos, launch videos and social media reels.',
    tier: 'additional',
    icon: 'circle-play',
  },
  {
    slug: 'educational-videos',
    name: 'Educational videos',
    description: 'Animated explainers, product tutorials and staff training videos.',
    tier: 'additional',
    icon: 'graduation-cap',
  },
  {
    slug: 'seo',
    name: 'Search engine optimization',
    description: 'Fix slow pages, broken redirects and indexing issues.',
    tier: 'additional',
    icon: 'search-check',
  },
  {
    slug: 'ai-integration',
    name: 'AI integration',
    description: 'Add document chat, text automation and smarter search to your app.',
    tier: 'additional',
    icon: 'sparkle',
  },
];

/** `From €3,000` on a main card (P5.UP.07), `Od 3.000 €` in Bosnian. */
export function fromPriceLabel(fromPrice: number, locale: SiteLocale = 'en'): string {
  return inLocale(
    locale,
    `From €${fromPrice.toLocaleString('en-US')}`,
    // Not toLocaleString: browsers and workerd ship without Bosnian number formats.
    `Od ${String(fromPrice).replace(/\B(?=(\d{3})+$)/g, '.')} €`,
  );
}

/** The offer in the language of the page; prices, icons and examples are the same in both. */
export function homeServices(locale: SiteLocale): readonly HomeService[] {
  if (locale === 'en') return HOME_SERVICES;
  return HOME_SERVICES.map((service) => {
    const { name, description, example, overviewExample } = SERVICE_TEXTS_BS[service.slug];
    return {
      ...service,
      name,
      description,
      ...(service.example && {
        example: { ...service.example, label: example ?? service.example.label },
      }),
      ...(service.overviewExample && {
        overviewExample: {
          ...service.overviewExample,
          label: overviewExample ?? service.overviewExample.label,
        },
      }),
    };
  });
}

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
