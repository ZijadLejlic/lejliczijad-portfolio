// Demo frontmatter for the service page harness at /_dev/service (P2.SRV.02). Shaped like a
// `services` entry after the schema ran; demo content only: no real price, claim or client.
import type { CollectionEntry } from 'astro:content';

import { DEMO_NEXT_PROJECT, DEMO_PROJECT } from '../case-study/full/project';

type Service = CollectionEntry<'services'>['data'];
type Project = CollectionEntry<'projects'>['data'];

export const DEMO_SERVICE: Service = {
  slug: 'web-app-development',
  title: 'Demo service: custom web app development',
  h1: 'Demo web app development for a team with a long heading',
  summary: 'Demo summary of the service in one or two sentences, shown under the title.',
  deliverables: ['Demo deliverable one', 'Demo deliverable two', 'Demo deliverable three'],
  audience: ['Demo audience one', 'Demo audience two'],
  process: [
    { title: 'Demo step one', description: 'Demo description of what happens in step one.' },
    { title: 'Demo step two', description: 'Demo description of what happens in step two.' },
    { title: 'Demo step three', description: 'Demo description of what happens in step three.' },
  ],
  tech: ['Astro', 'TypeScript', 'PostgreSQL'],
  fromPrice: 4500,
  relatedProjects: [],
  faq: [
    { q: 'Demo question one?', a: 'Demo answer one.' },
    { q: 'Demo question two?', a: 'Demo answer two.' },
    { q: 'Demo question three?', a: 'Demo answer three.' },
    { q: 'Demo question four?', a: 'Demo answer four.' },
  ],
  seo: {
    title: 'Demo service page — Zijad Lejlić',
    description:
      'Demo meta description for the service harness. It only exists to exercise the service layout and is never built for production at all.',
    keywords: ['demo'],
  },
};

export const DEMO_SERVICE_PROJECTS: Project[] = [DEMO_PROJECT, DEMO_NEXT_PROJECT];
