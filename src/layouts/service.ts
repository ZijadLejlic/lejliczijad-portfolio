// Pure rules behind the service page template (P2.SRV.02, prd.md §7.4): paths, the price line,
// copy and the JSON-LD graph. Kept out of the .astro files so unit tests cover them without
// rendering.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { serviceLabels, type ServiceSlug } from '@/layouts/case-study';
import { localLink, localePath, type SiteLocale } from '@/lib/i18n';
import { pageExists } from '@/lib/seo/llms-txt';
import {
  breadcrumbList,
  createGraph,
  entityId,
  faqPage,
  person,
  service,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const SERVICES_PATH = '/services';
/** The calculator page (prd.md §7.9, P2.EST). The Estimate button stays hidden until it exists. */
export const ESTIMATE_PATH = '/estimate';

export function servicePath(slug: string): string {
  return `${SERVICES_PATH}/${slug}`;
}

/** Services › This service, the same list for the visible trail and the JSON-LD BreadcrumbList. */
export function serviceBreadcrumbs(
  title: string,
  slug: string,
  locale: SiteLocale = 'en',
): BreadcrumbItem[] {
  return [
    { name: locale === 'bs' ? 'Usluge' : 'Services', path: localePath(SERVICES_PATH, locale) },
    { name: title, path: localePath(servicePath(slug), locale) },
  ];
}

/** Whether the page can link to the calculator: only once its page file is in `src/pages`. */
export function estimatePageExists(routeFiles: readonly string[]): boolean {
  return pageExists(ESTIMATE_PATH, routeFiles);
}

/** What the starting price is for, on the services that have a public one (P5.UP.09). */
const PRICE_SUBJECTS: Readonly<Partial<Record<string, string>>> = {
  'web-app-development': 'Web apps',
  'website-development': 'Business websites',
};

/**
 * "Web apps from €3,000" (prd.md §7.4). `undefined` when the service has no starting price, so the
 * section shows the "ask for a quote" line instead of an invented number.
 */
export function fromPriceLabel(
  fromPrice: number | undefined,
  slug?: string,
  locale: SiteLocale = 'en',
): string | undefined {
  if (fromPrice === undefined) return undefined;
  if (!Number.isInteger(fromPrice) || fromPrice <= 0) {
    throw new Error(`fromPrice must be a positive whole number of euros, got ${fromPrice}.`);
  }
  if (locale === 'bs') {
    const subject =
      slug === 'web-app-development'
        ? 'Web aplikacije'
        : slug === 'website-development'
          ? 'Poslovne web stranice'
          : 'Projekti';
    return `${subject} od ${String(fromPrice).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
  }
  const subject = (slug && PRICE_SUBJECTS[slug]) || 'Projects typically';
  return `${subject} from €${fromPrice.toLocaleString('en-US')}`;
}

/** Same pairing as the Services section on Home: the name visitors see for this service. */
export function serviceName(slug: ServiceSlug, locale: SiteLocale = 'en'): string {
  const [name] = serviceLabels([slug], locale);
  if (name === undefined) throw new Error(`Unknown service slug "${slug}".`);
  return name;
}

export interface ServiceLink {
  label: string;
  hreflang?: 'en';
  /** Missing while the service has no page of its own, so a case study never links to a 404. */
  href?: string;
}

/** The services of a case study, each linked to its page once that exists (P2.SEO.04). */
export function serviceLinks(
  slugs: readonly ServiceSlug[],
  published: ReadonlySet<string>,
  locale: SiteLocale = 'en',
): ServiceLink[] {
  return slugs.map((slug) => {
    const label = serviceName(slug, locale);
    return published.has(slug) ? localLink({ label, href: servicePath(slug) }, locale) : { label };
  });
}

/**
 * The videos a service page shows, in the order the service lists them. An unknown file name stops
 * the build, so a renamed video can't silently disappear from the page.
 */
export function pickVideos<Video extends { file: string }>(
  all: readonly Video[],
  files: readonly string[],
): Video[] {
  return files.map((file) => {
    const video = all.find((candidate) => candidate.file === file);
    if (!video) throw new Error(`Unknown video "${file}" in a service entry.`);
    return video;
  });
}

export const SERVICE_COPY = {
  eyebrow: 'Services',
  deliverablesTitle: 'What you get',
  audienceTitle: 'Who it is for',
  processTitle: 'How it works',
  videosTitle: 'Sample videos',
  projectsTitle: 'Relevant projects',
  techTitle: 'Technologies',
  priceTitle: 'Price and timeline',
  priceFallback: 'Every project is different. Book a call and I will send a quote.',
  priceNote:
    'An estimate, not a quote. The final price comes after a discovery call, once we agree on the scope.',
  priceLink: 'Get a price range in the calculator',
  faqTitle: 'Frequently asked questions',
  cta: {
    title: 'Ready to talk about your project?',
    text: 'Tell me what you want to build. I reply within one business day.',
    book: { label: 'Book a call', href: '/contact' },
    estimate: { label: 'Get an estimate', href: ESTIMATE_PATH },
  },
} as const;

export interface ServiceGraphInput {
  slug: string;
  title: string;
  summary: string;
  faq: readonly { q: string; a: string }[];
}

/**
 * The page's JSON-LD (prd.md §7.4, tech.md §12.2): WebSite, Person, BreadcrumbList, a WebPage whose
 * main entity is the Service, the Service (provider is the Person) and a FAQPage with the same
 * questions that are visible on the page.
 */
export function serviceGraph(input: ServiceGraphInput, locale: SiteLocale = 'en'): JsonLdGraph {
  const path = localePath(servicePath(input.slug), locale);
  const serviceNode = service({
    path,
    name: input.title,
    description: input.summary,
  });
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(serviceBreadcrumbs(input.title, input.slug, locale)),
    webPage({
      path,
      name: input.title,
      description: input.summary,
      breadcrumb: true,
      mainEntity: entityId(path, 'service'),
    }),
    serviceNode,
    faqPage({ path, questions: input.faq.map((item) => ({ question: item.q, answer: item.a })) }),
  ]);
}
