// Pure data and rules behind /process (P2.PAGES.01, prd.md §7.6): the six phases, the working
// terms, meta and the JSON-LD graph. Kept out of the .astro file so unit tests cover them without
// rendering. Terms (payment, ownership, support, channels) repeat what /faq says; change both.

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

export const PROCESS_PAGE_PATH = '/process';

export const PROCESS_BREADCRUMBS: readonly BreadcrumbItem[] = [
  { name: 'Process', path: PROCESS_PAGE_PATH },
];

export const PROCESS_COPY = {
  eyebrow: 'Process',
  title: 'From discovery call to launch and support',
  lead: 'See what you’ll get at each stage and how long it typically takes.',
  note: 'Durations are typical for web apps and websites. Your proposal confirms them for your project.',
  overviewLabel: 'Project phases',
  termsTitle: 'Communication, payment and code',
  faqLabel: 'More answers in the FAQ',
  workLabel: 'See finished projects',
} as const;

export const PHASE_LABELS = {
  happens: 'What happens',
  gets: 'What you get',
  duration: 'How long',
  tools: 'Tools',
} as const;

export interface ProcessPhase {
  /** Anchor of the phase on the page; a public link, so do not rename it. */
  id: string;
  name: string;
  happens: string;
  gets: string;
  duration: string;
  tools: readonly string[];
}

export const PROCESS_PHASES: readonly ProcessPhase[] = [
  {
    id: 'discovery-call',
    name: 'Discovery call',
    happens:
      'We talk through your goals, your users and what success looks like. You don’t need a formal brief.',
    gets: 'A clear picture of the problem, and an early, honest answer on whether your deadline and budget fit.',
    duration: 'A 15-minute intro call or a 45-minute consultation',
    tools: ['Cal.com', 'Google Meet'],
  },
  {
    id: 'proposal-estimate',
    name: 'Proposal & estimate',
    happens:
      'I turn our call into a written plan: what goes into the first release, what waits and how payment is split.',
    gets: 'A proposal with the scope, a fixed quote in euros, a timeline and milestones. I sign an NDA on request.',
    duration: 'A few days after the call',
    tools: ['Email', 'Excalidraw'],
  },
  {
    id: 'design',
    name: 'Design',
    happens:
      'Sketches and wireframes first, then the key screens. You react before development starts.',
    gets: 'Wireframes and screen designs you can comment on and approve.',
    duration: 'About 1–2 weeks',
    tools: ['Excalidraw', 'Figma'],
  },
  {
    id: 'development',
    name: 'Development',
    happens: 'I build in small steps so you can give feedback as the project takes shape.',
    gets: 'A weekly demo, short written updates and the code in your repository.',
    duration: 'Several weeks, depending on scope',
    tools: ['Next.js', 'React', 'TypeScript', 'Supabase', 'GitHub'],
  },
  {
    id: 'launch',
    name: 'Launch',
    happens: 'We test together, connect your domain and go live.',
    gets: 'A live product on hosting accounts in your name, and a short walkthrough of how to run it.',
    duration: 'A few days',
    tools: ['Vercel', 'Supabase', 'GitHub'],
  },
  {
    id: 'support',
    name: 'Support',
    happens: 'I fix bugs in what I built. New features run as separate small projects.',
    gets: 'A direct line to the person who wrote the code.',
    duration: 'As long as we agree',
    tools: ['Email', 'GitHub'],
  },
];

export const PROCESS_TERMS: readonly { name: string; text: string }[] = [
  {
    name: 'Communication',
    text: 'Email, Slack or Google Meet. I work in Central European Time and reply within 24 hours on business days.',
  },
  {
    name: 'Payment',
    text: 'Payment is split into milestones agreed in the proposal. No work starts without the first one. Bank transfer (SEPA or SWIFT) or Wise.',
  },
  {
    name: 'Code ownership',
    text: 'You own the code. It lives in your repository, and the hosting accounts are in your name.',
  },
];

export const PROCESS_META: PageMeta = assertMeta(
  {
    title: `How a Project Runs: ${site.name}`,
    description:
      'How a web project with Zijad Lejlić runs in six phases, from discovery call to support: what happens, what you get, how long it takes and the tools.',
  },
  'PROCESS_META',
);

export function processGraph(
  path = PROCESS_PAGE_PATH,
  meta: { title: string; description: string } = PROCESS_META,
  crumbs: readonly BreadcrumbItem[] = PROCESS_BREADCRUMBS,
): JsonLdGraph {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(crumbs),
    webPage({
      path,
      name: meta.title,
      description: meta.description,
      breadcrumb: true,
    }),
  ]);
}
