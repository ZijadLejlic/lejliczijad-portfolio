// Contact page copy and data (P1.CONT.01, prd.md §7.10). The two call types link straight to the
// Cal.com event types from site.ts; the click-to-load embed (facade) replaces the plain link in
// P1.CONT.02 without changing this list; the contact form (P1.CONT.03) is in contact-form.ts.
import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { site } from '@/data/site';

export interface CallType {
  /** Anchor id of the card; also ties its heading to the region. */
  id: string;
  title: string;
  /** Mono label above the title: length and price. */
  meta: string;
  description: string;
  /** Cal.com event type URL. */
  href: string;
  cta: string;
}

/** Event types from P0.ACC.04 (15 min, free) and P0.ACC.05 (45 min, asks type, budget, timeline). */
export const CALL_TYPES: readonly CallType[] = [
  {
    id: 'intro-call',
    title: 'Intro call',
    meta: '15 min · Free',
    description:
      'A short first conversation about what you want to build and whether I am the right fit for it.',
    href: site.cal.intro,
    cta: 'Book an intro call',
  },
  {
    id: 'project-consultation',
    title: 'Project consultation',
    meta: '45 min',
    description:
      'A deeper look at your project. When you book, you share the project type, budget and timeline, so we can use the time well.',
    href: site.cal.consultation,
    cta: 'Book a consultation',
  },
];

export const CONTACT_COPY = {
  eyebrow: 'Contact',
  title: "Let's talk about your project",
  lead: 'Book a call that fits where you are, or send me an email. You talk to me directly, from the first message on.',
  callsTitle: 'Book a call',
  infoTitle: 'Other ways to reach me',
  /** prd.md §7.10. */
  replyTime: 'I reply within 24h on business days.',
} as const;

/** Trail after Home (P1.DS.22); the same list feeds the visible breadcrumbs and the JSON-LD. */
export const CONTACT_BREADCRUMBS: readonly BreadcrumbItem[] = [
  { name: 'Contact', path: '/contact' },
];

/** `<title>` (≤ 60, tech.md §12.1) and meta description (140–160). */
export const CONTACT_META = {
  title: `Contact & Book a Call — ${site.name}`,
  description:
    'Book a free 15-minute intro call or a 45-minute project consultation with full-stack developer Zijad Lejlić, or email me directly. Replies within 24h.',
} as const;
