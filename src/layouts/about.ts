// Pure data and rules behind /about (P1.ABOUT.02, prd.md §7.5): copy, meta and the JSON-LD graph.
// Kept out of the .astro file so unit tests cover them without rendering. Task 04 refines the
// story using the approved CV and case studies. Payment, support and languages stay aligned with
// /faq and /process.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { KNOWS_ABOUT } from '@/lib/seo/home-graph';
import { pageExists } from '@/lib/seo/llms-txt';
import { assertMeta, type PageMeta } from '@/layouts/lab';
import {
  breadcrumbList,
  createGraph,
  person,
  profilePage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const ABOUT_PATH = '/about';
export const EXPERIENCE_PATH = `${ABOUT_PATH}#timeline-title`;
export const RESUME_PATH = '/resume';

export const ABOUT_TEASER = {
  title: 'Meet the developer behind the work',
  lead: 'I’m Zijad Lejlić, a full-stack developer. I work directly with clients to build websites and business applications around real workflows, from patient records to fuel inventory and invoicing.',
  aboutLabel: 'More about me',
} as const;

/** Keep the profile action usable until the dedicated resume page ships. */
export function careerLink(routeFiles: readonly string[]) {
  return pageExists(RESUME_PATH, routeFiles)
    ? { href: RESUME_PATH, label: 'View resume' }
    : { href: EXPERIENCE_PATH, label: 'View experience' };
}

export const ABOUT_BREADCRUMBS: readonly BreadcrumbItem[] = [{ name: 'About', path: ABOUT_PATH }];

export const ABOUT_META: PageMeta = assertMeta(
  {
    title: 'About Zijad Lejlić, Full-Stack Web Developer',
    description:
      'I’m Zijad Lejlić, a full-stack web developer in Bosnia and Herzegovina. I build websites and business web apps, with direct communication for remote projects.',
  },
  'ABOUT_META',
);

export const ABOUT_COPY = {
  eyebrow: 'About',
  title: 'A developer with firsthand business experience',
  /** The end of `title` that is set in the accent color; the page fails to build if it drifts. */
  titleAccent: 'firsthand business experience',
  portraitAlt:
    'Zijad Lejlić, smiling, with short dark hair, a beard, round glasses, a green vest and a black tie',
  storyTitle: 'My story',
  valuesTitle: 'How I work',
  stackTitle: 'Tools I build with',
  timelineTitle: 'Experience',
  certificate: 'Certificate: Cisco CCNA Routing & Switching.',
  abroadTitle: 'Working with me from abroad',
  avicenaLabel: 'See the Avicena management system',
  ctaTitle: 'Have a project in mind?',
  ctaText: 'Book a 15-minute intro call.',
} as const;

export const ABOUT_STORY: readonly string[] = [
  'I’m Zijad Lejlić, a full-stack web developer based in Brčko, Bosnia and Herzegovina. I’ve worked inside a dental clinic, not just on software for one.',
  'Since 2020, I’ve worked as an IT administrator at Avicena, looking after its systems, network, and backups. I built its management system around the way doctors, reception staff, and lab technicians work: patient records, appointments, and lab orders in one place.',
  'I was the solo full-stack developer for Avicena, Karamujić Petrol, Limont, and KP Bau. My work spans patient records, fuel orders and stock, invoices and delivery notes, and job sites and vehicle service reminders. I start with what people need to get done, then build the website or application around it.',
];

/** Splits the H1 so its last words can take the accent color. */
export function splitTitle(title: string, accent: string): [string, string] {
  if (!title.endsWith(accent)) throw new Error(`About title must end with "${accent}".`);
  return [title.slice(0, -accent.length), accent];
}

export interface AboutItem {
  name: string;
  text: string;
}

/** Which drawing a value gets (WorkValues.astro). */
export type ValueArt = 'direct' | 'demo' | 'updates' | 'support';

export const ABOUT_VALUES: readonly (AboutItem & { art: ValueArt })[] = [
  {
    art: 'direct',
    name: 'You work with me directly.',
    text: 'No account managers and no hand-offs.',
  },
  {
    art: 'demo',
    name: 'A demo every week.',
    text: 'You see the progress and can change direction early.',
  },
  {
    art: 'updates',
    name: 'Clear written updates.',
    text: 'You get short progress updates, and we keep agreements in writing.',
  },
  {
    art: 'support',
    name: 'Support after launch.',
    text: 'I fix bugs in what I built. New features are separate small projects.',
  },
];

export interface StackGroup {
  name: string;
  items: readonly string[];
  example: { label: string; href: string };
}

export const ABOUT_STACK: readonly StackGroup[] = [
  {
    name: 'Web applications',
    items: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS'],
    example: { label: 'Avicena clinic management', href: '/work/avicena' },
  },
  {
    name: 'Websites',
    items: ['Astro', 'Webflow', 'JavaScript', 'HTML', 'CSS'],
    example: { label: 'APS Aluminium website', href: '/work/aps-aluminium' },
  },
  {
    name: 'Back end and data',
    items: ['Supabase', 'PostgreSQL', 'Java', 'PHP'],
    example: { label: 'Limont document management', href: '/work/limont' },
  },
  {
    name: 'Deployment and email',
    items: ['Vercel', 'Resend'],
    example: { label: 'Karamujić Petrol', href: '/work/karamujic-petrol' },
  },
];

export interface TimelineEntry {
  when: string;
  what: string;
  detail?: string;
  /** First and last year on the axis; no `to` means the job goes on. */
  from: number;
  to?: number;
}

export const ABOUT_TIMELINE: readonly TimelineEntry[] = [
  {
    when: '2024 – present',
    what: 'Freelance Full-Stack Developer',
    detail: 'Websites and business systems, working directly with clients.',
    from: 2024,
  },
  {
    when: '2020 – present',
    what: 'IT Administrator, Avicena dental polyclinic, Brčko',
    detail: 'IT systems, network, backups, and the clinic management system.',
    from: 2020,
  },
  { when: '2020', what: 'Web development workshops, Youth PRONI, Brčko', from: 2020, to: 2020 },
  { when: '2019', what: 'Junior Java Developer, AtisNet, Brčko', from: 2019, to: 2019 },
  {
    when: '2016 – 2020',
    what: 'Bachelor of Engineering Informatics, eMPIRICA',
    from: 2016,
    to: 2020,
  },
];

/** Years drawn on the axis; everything after the last one is the open "Present" column. */
export const TIMELINE_YEARS: readonly number[] = [
  2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024,
];
export const TIMELINE_PRESENT = 'Present';

export const ABOUT_ABROAD: readonly AboutItem[] = [
  {
    name: 'Time zone',
    text: 'Based in Central Europe (CET/CEST). For US clients, we agree on a weekly call time that works for both of us.',
  },
  {
    name: 'Languages',
    text: 'English for all projects. I also speak Bosnian, Croatian, and Serbian, and basic German.',
  },
  {
    name: 'Communication',
    text: 'We use email, Slack, or Google Meet. Written updates keep the project moving between calls.',
  },
  {
    name: 'Payment',
    text: 'Quotes are in euros, with payments tied to agreed milestones. Pay by bank transfer (SEPA or SWIFT) or Wise.',
  },
];

export function aboutGraph(
  path = ABOUT_PATH,
  meta: { title: string; description: string } = ABOUT_META,
  crumbs: readonly BreadcrumbItem[] = ABOUT_BREADCRUMBS,
): JsonLdGraph {
  return createGraph([
    webSite(),
    person({ knowsAbout: [...KNOWS_ABOUT] }),
    breadcrumbList(crumbs),
    profilePage({
      path,
      name: meta.title,
      description: meta.description,
      breadcrumb: true,
    }),
  ]);
}
