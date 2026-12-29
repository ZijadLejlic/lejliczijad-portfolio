// Pure data and rules behind /about (P1.ABOUT.02, prd.md §7.5): copy, meta and the JSON-LD graph.
// Kept out of the .astro file so unit tests cover them without rendering. Zijad approved the copy
// word for word on 2026-12-29 (P1.ABOUT.01): do not reword it here. Payment, support and languages
// repeat what /faq and /process say; change them together.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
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

export const ABOUT_BREADCRUMBS: readonly BreadcrumbItem[] = [{ name: 'About', path: ABOUT_PATH }];

export const ABOUT_META: PageMeta = assertMeta(
  {
    title: 'About Zijad Lejlić, Full-Stack Web Developer',
    description:
      'I’m Zijad Lejlić, a full-stack web developer from Bosnia and Herzegovina. I build web apps and websites for clients abroad, and you work with me directly.',
  },
  'ABOUT_META',
);

export const ABOUT_COPY = {
  eyebrow: 'About',
  title: 'A full-stack web developer from Bosnia and Herzegovina you talk to directly',
  portraitAlt: 'Zijad Lejlić, smiling slightly, with short dark hair, a beard and a white T-shirt',
  storyTitle: 'Story',
  valuesTitle: 'How I work',
  stackTitle: 'Stack',
  timelineTitle: 'Timeline',
  certificate: 'Certificate: Cisco CCNA Routing & Switching.',
  abroadTitle: 'Working with me from abroad',
  ctaTitle: 'Have a project in mind?',
  ctaText: 'Book a 15-minute intro call.',
} as const;

export const ABOUT_STORY: readonly string[] = [
  'I’m Zijad Lejlić, a full-stack web developer. I live in Brčko and build web apps, websites, and the videos that launch them.',
  'I hold a Bachelor of Engineering Informatics from eMPIRICA. I started as a junior Java developer in 2019 and later ran web development workshops at Youth PRONI.',
  'Since 2020 I have worked as an IT administrator at Avicena, a dental polyclinic in Brčko. I look after its systems, network, and backups, and I built the clinic’s management system. That work taught me to build software around how people actually spend their day.',
];

export interface AboutItem {
  name: string;
  text: string;
}

export const ABOUT_VALUES: readonly AboutItem[] = [
  { name: 'You work with me directly.', text: 'No account managers and no hand-offs.' },
  { name: 'A demo every week.', text: 'You see the progress and can change direction early.' },
  { name: 'Clear written updates.', text: 'Short notes, and agreements in writing.' },
  {
    name: 'Support after launch.',
    text: 'I fix bugs in what I built. New features are separate small projects.',
  },
];

export interface StackGroup {
  name: string;
  items: readonly string[];
}

export const ABOUT_STACK: readonly StackGroup[] = [
  {
    name: 'Front end',
    items: ['TypeScript', 'JavaScript', 'React', 'Next.js', 'Astro', 'Tailwind CSS', 'HTML', 'CSS'],
  },
  { name: 'Back end and data', items: ['Supabase', 'PostgreSQL', 'PHP'] },
  { name: 'Delivery', items: ['Vercel', 'Resend', 'Webflow'] },
];

export interface TimelineEntry {
  when: string;
  what: string;
}

export const ABOUT_TIMELINE: readonly TimelineEntry[] = [
  { when: '2020 – present', what: 'IT Administrator, Avicena polyclinic, Brčko' },
  { when: '2020', what: 'Web development workshops, Youth PRONI, Brčko' },
  { when: '2019', what: 'Junior Java Developer, AtisNet, Brčko' },
  { when: '2016 – 2020', what: 'Bachelor of Engineering Informatics, eMPIRICA' },
];

export const ABOUT_ABROAD: readonly AboutItem[] = [
  {
    name: 'Time zone',
    text: 'Central European Time (CET). For US clients we agree on one fixed call slot a week.',
  },
  {
    name: 'Languages',
    text: 'English for all projects. I also speak Bosnian, Croatian, and Serbian, and basic German.',
  },
  {
    name: 'Communication',
    text: 'Email, Slack, or Google Meet, with short written updates.',
  },
  {
    name: 'Payment',
    text: 'Quotes are in euros. Bank transfer (SEPA or SWIFT) or Wise.',
  },
];

export function aboutGraph(): JsonLdGraph {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(ABOUT_BREADCRUMBS),
    profilePage({
      path: ABOUT_PATH,
      name: ABOUT_META.title,
      description: ABOUT_META.description,
      breadcrumb: true,
    }),
  ]);
}
