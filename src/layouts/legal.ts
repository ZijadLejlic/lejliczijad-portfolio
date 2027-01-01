// Pure rules behind the legal pages (prd.md §7.14): Privacy Policy (P1.LEGAL.01), Impressum and
// Terms (P1.LEGAL.02–03), all on the same LegalLayout. Kept out of the .astro files so unit tests
// cover meta lengths, the processor list and the JSON-LD without rendering.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { site } from '@/data/site';
import { assertMeta, type PageMeta } from '@/layouts/lab';
import {
  breadcrumbList,
  createGraph,
  person,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const PRIVACY_PATH = '/privacy';
export const IMPRESSUM_PATH = '/impressum';

/** Date of the last change to the policy text (prd.md §7.14); bump it with every edit. */
export const PRIVACY_UPDATED = '2026-12-31';

const UPDATED_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** `2026-12-12` → `December 12, 2026`. Throws on anything that is not a real calendar date. */
export function formatLegalDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const date = match ? new Date(`${isoDate}T00:00:00Z`) : undefined;
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== isoDate) {
    throw new Error(`Invalid legal page date "${isoDate}", expected YYYY-MM-DD.`);
  }
  return UPDATED_FORMAT.format(date);
}

export const PRIVACY_BREADCRUMBS: readonly BreadcrumbItem[] = [
  { name: 'Privacy Policy', path: PRIVACY_PATH },
];

export const PRIVACY_COPY = {
  eyebrow: 'Legal',
  title: 'Privacy Policy',
  lead: 'What happens to your data when you visit this site, send me a message or book a call. In short: no cookies, no ads, no tracking across sites, and nothing from other services loads until you click.',
} as const;

export const PRIVACY_META: PageMeta = assertMeta(
  {
    title: `Privacy Policy — ${site.name}`,
    description:
      'How lejliczijad.com handles your data: no cookies or ads, what the contact form and call booking collect, who processes it for me, and your rights under GDPR.',
  },
  'PRIVACY_META',
);

/**
 * Services that process personal data for this site (tech.md §15). One entry per row of that table,
 * plus Google, which hosts my calendar (Cal.com writes bookings into it) and YouTube. Adding a
 * service here needs the same ADR as adding it to tech.md §15.
 */
export interface Processor {
  /** Stable id; tests match it against tech.md §15. */
  id: 'cloudflare' | 'umami' | 'resend' | 'hostinger' | 'cal' | 'google';
  name: string;
  /** What it does for this site. */
  purpose: string;
  /** Personal data it receives. */
  data: string;
  /** Where the provider is based (not every server it uses). */
  basedIn: string;
  /** The provider's own privacy policy. */
  policyUrl: string;
}

export const PRIVACY_PROCESSORS: readonly Processor[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare, Inc.',
    purpose:
      'Hosting, content delivery, protection against attacks, Turnstile spam check, privacy-friendly Web Analytics, and storage of the free guide file.',
    data: 'IP address, browser and device details, pages requested, and the Turnstile check result.',
    basedIn: 'United States',
    policyUrl: 'https://www.cloudflare.com/privacypolicy/',
  },
  {
    id: 'umami',
    name: 'Umami Software, Inc. (Umami Cloud)',
    purpose: 'Cookie-free visitor statistics.',
    data: 'Pages viewed, referring site, browser, operating system, device type, country, and button clicks such as "Book a call".',
    basedIn: 'United States',
    policyUrl: 'https://umami.is/privacy',
  },
  {
    id: 'resend',
    name: 'Resend (Plus Five Five, Inc.)',
    purpose:
      'Sends the emails the site creates: your message to me and any reply the site sends you.',
    data: 'Your name, email address and everything you write in the form.',
    basedIn: 'United States',
    policyUrl: 'https://resend.com/legal/privacy-policy',
  },
  {
    id: 'hostinger',
    name: 'Hostinger International Ltd.',
    purpose: `Hosts my mailbox, ${site.email}.`,
    data: 'Every email you send me and every email I send you.',
    basedIn: 'Cyprus (EU)',
    policyUrl: 'https://www.hostinger.com/legal/privacy-policy',
  },
  {
    id: 'cal',
    name: 'Cal.com, Inc.',
    purpose: 'Call booking, only after you open the booking page or widget.',
    data: 'The name, email address, time slot and answers you enter when you book.',
    basedIn: 'United States',
    policyUrl: 'https://cal.com/privacy',
  },
  {
    id: 'google',
    name: 'Google LLC',
    purpose:
      'Videos hosted on YouTube, if there are any, only after you press play, and my calendar, where Cal.com adds the calls you book.',
    data: 'For YouTube videos: IP address, browser details and how you use the player. For bookings: the booking details above.',
    basedIn: 'United States',
    policyUrl: 'https://policies.google.com/privacy',
  },
];

/** WebSite + Person + BreadcrumbList + WebPage for a legal page, with its last change date. */
export function legalPageGraph(options: {
  path: string;
  meta: PageMeta;
  breadcrumbs: readonly BreadcrumbItem[];
  updated: string;
}): JsonLdGraph {
  formatLegalDate(options.updated);
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(options.breadcrumbs),
    webPage({
      path: options.path,
      name: options.meta.title,
      description: options.meta.description,
      breadcrumb: true,
      dateModified: options.updated,
    }),
  ]);
}

export const TERMS_PATH = '/terms';

/** Date of the last change to the terms text; bump it with every edit. */
export const TERMS_UPDATED = '2026-12-29';

export const TERMS_BREADCRUMBS: readonly BreadcrumbItem[] = [
  { name: 'Terms of Service', path: TERMS_PATH },
];

export const TERMS_COPY = {
  eyebrow: 'Legal',
  title: 'Terms of Service',
  lead: 'The ground rules for using this site: what you can do with the content, what the site does and does not promise, and which law applies. They cover the site, not any project we might do together.',
} as const;

export const TERMS_META: PageMeta = assertMeta(
  {
    title: `Terms of Service — ${site.name}`,
    description:
      'The terms for using lejliczijad.com: who runs it, how to use its content, what it does not promise, and which law applies. Projects get their own contract.',
  },
  'TERMS_META',
);

export function termsGraph(): JsonLdGraph {
  return legalPageGraph({
    path: TERMS_PATH,
    meta: TERMS_META,
    breadcrumbs: TERMS_BREADCRUMBS,
    updated: TERMS_UPDATED,
  });
}

export function privacyGraph(): JsonLdGraph {
  return legalPageGraph({
    path: PRIVACY_PATH,
    meta: PRIVACY_META,
    breadcrumbs: PRIVACY_BREADCRUMBS,
    updated: PRIVACY_UPDATED,
  });
}

/** Date of the last change to the Impressum text; bump it with every edit. */
export const IMPRESSUM_UPDATED = '2026-12-29';

export const IMPRESSUM_BREADCRUMBS: readonly BreadcrumbItem[] = [
  { name: 'Impressum', path: IMPRESSUM_PATH },
];

export const IMPRESSUM_COPY = {
  eyebrow: 'Legal',
  title: 'Impressum',
  lead: 'Who is behind this site and how to reach me.',
} as const;

export const IMPRESSUM_META: PageMeta = assertMeta(
  {
    title: `Impressum — ${site.name}`,
    description:
      'Legal notice for lejliczijad.com: the site is run by Zijad Lejlić, a freelance full-stack developer in Brčko, Bosnia and Herzegovina. Contact by email.',
  },
  'IMPRESSUM_META',
);

export function impressumGraph(): JsonLdGraph {
  return legalPageGraph({
    path: IMPRESSUM_PATH,
    meta: IMPRESSUM_META,
    breadcrumbs: IMPRESSUM_BREADCRUMBS,
    updated: IMPRESSUM_UPDATED,
  });
}
