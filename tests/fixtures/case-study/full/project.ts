// Demo frontmatter for the full case study harness at /_dev/case-study (P1.WORK.03). Shaped like a
// `projects` entry after the schema ran; demo content only: no real client, number or quote.
import type { CollectionEntry } from 'astro:content';

import avatar from '../images/avatar.png';
import calendar from '../images/screen-calendar.png';
import dashboard from '../images/screen-dashboard.png';

type Project = CollectionEntry<'projects'>['data'];

export const DEMO_PROJECT: Project = {
  title: 'Demo Clinic: one place for every appointment',
  heading: 'Demo Clinic: appointment system',
  slug: 'demo-clinic',
  client: { name: 'Demo Clinic', country: 'Demo country', industry: 'Healthcare (demo)' },
  type: 'app',
  format: 'full',
  featured: true,
  order: 1,
  year: 2026,
  duration: '4 months (demo)',
  role: 'Solo full-stack developer',
  services: ['web-app-development', 'seo'],
  stack: ['Astro', 'TypeScript', 'PostgreSQL'],
  cardDescription: 'Clinic appointments and patient records',
  problem: 'Demo problem sentence: what hurt before the project.',
  summary: 'Demo summary of the project in one or two sentences, shown under the title.',
  outcome: 'Demo result sentence for the summary card.',
  callQuestion: 'Still tracking appointments on paper?',
  liveUrl: 'https://www.example.com',
  cover: dashboard,
  coverAlt: 'Demo dashboard with placeholder charts',
  thumb: dashboard,
  thumbAlt: 'Demo dashboard thumbnail',
  seo: {
    title: 'Demo Clinic: Demo Outcome — Case Study',
    description:
      'Demo meta description for the case study harness. It only exists to exercise the full case study layout and is never built for production at all.',
    keywords: ['demo'],
  },
  publishedAt: new Date('2026-12-01'),
  draft: true,
};

export const DEMO_NEXT_PROJECT: Project = {
  ...DEMO_PROJECT,
  title: 'Demo Booking: the next demo project',
  heading: 'Demo Booking: reservations app',
  slug: 'demo-booking',
  cardDescription: 'Online reservations',
  client: { name: 'Demo Booking', country: 'Demo country', industry: 'Hospitality (demo)' },
  thumb: calendar,
  thumbAlt: 'Demo calendar thumbnail',
};

export const DEMO_TESTIMONIAL = {
  quote: 'Demo quote text. Real quotes come verbatim from the testimonials collection.',
  author: 'Demo Author',
  role: 'Demo Role',
  company: 'Demo Company',
  photo: avatar,
};
