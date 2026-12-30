// Pure rules behind the Services overview /services (P2.SRV.01, prd.md §7.4): copy, meta, the
// JSON-LD graph and the link rule. Kept out of the .astro files so unit tests cover them.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { SERVICES_PATH, type ServiceSlug } from '@/components/sections/services';
import { caseStudyPath } from '@/layouts/case-study';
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
  title: 'Services',
  lead: 'I build custom software for your team and public websites for your customers. I can also help with video, technical SEO and AI features.',
  coreTitle: 'Web development',
  additionalTitle: 'Additional services',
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

interface ServiceExample {
  slug: string;
  label: string;
}

interface ServiceOverview {
  description: string;
  examples: readonly ServiceExample[];
}

// The overview explains what the service includes; Home only introduces the offer.
export const SERVICE_OVERVIEWS: Record<ServiceSlug, ServiceOverview> = {
  'web-app-development': {
    description:
      'I build internal business systems and customer-facing apps with user accounts, shared records and PDF exports. For Karamujić Petrol, I built software for fuel stock, sales and supplier debts.',
    examples: [
      { slug: 'karamujic-petrol', label: 'Karamujić Petrol — fuel management' },
      { slug: 'limont', label: 'Limont — invoicing system' },
    ],
  },
  'website-development': {
    description:
      'I design and develop responsive landing pages and multi-page sites, including catalogs and inquiry forms. Promax Home uses a product catalog to present its chair range online.',
    examples: [
      { slug: 'promax-home', label: 'Promax Home — product catalog' },
      { slug: 'aligner', label: 'Avicena Aligner — treatment landing page' },
    ],
  },
  'promo-videos': {
    description:
      'I create short videos for campaigns or product launches, with motion graphics and on-screen text. The Rezervacija promo shows how salon booking and calendar management work.',
    examples: [{ slug: 'rezervacija', label: 'Rezervacija — booking app promo' }],
  },
  'educational-videos': {
    description:
      'I turn a process or product into a visual explanation with animation, captions or narration. For Avicena Aligner, I created an explainer about why clear aligners need daily wear time.',
    examples: [{ slug: 'aligner', label: 'Avicena Aligner — animated explainer' }],
  },
  seo: {
    description:
      'I audit your website and fix technical issues such as duplicate URLs, slow images, missing structured data and redirect errors during a redesign.',
    examples: [{ slug: 'aps-aluminium', label: 'APS Aluminium — company website' }],
  },
  'ai-integration': {
    description:
      'I can add features such as chat over your business documents or automatic text drafting to a web app, with agreed limits on data access and cost.',
    examples: [],
  },
};

export function serviceExamples(slug: ServiceSlug, publishedProjects: ReadonlySet<string>) {
  return SERVICE_OVERVIEWS[slug].examples
    .filter((example) => publishedProjects.has(example.slug))
    .map((example) => ({ label: example.label, href: caseStudyPath(example.slug) }));
}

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
