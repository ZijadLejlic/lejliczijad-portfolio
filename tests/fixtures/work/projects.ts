// Demo projects for the Work listing harness at /_dev/work (P1.WORK.01). Shaped like `projects`
// entries after the schema ran; demo content only: no real client, project or number. Listed in a
// shuffled order on purpose, so the harness proves the listing sorts them.
import type { CollectionEntry } from 'astro:content';

import { DEMO_PROJECT } from '../case-study/full/project';
import calendar from '../case-study/images/screen-calendar.png';
import mobile from '../case-study/images/screen-mobile.png';
import poster from '../case-study/images/poster.png';

type Project = CollectionEntry<'projects'>['data'];
type Video = CollectionEntry<'videos'>['data'];

function demo(overrides: Partial<Project> & Pick<Project, 'title' | 'slug'>): Project {
  return {
    ...DEMO_PROJECT,
    ...overrides,
    client: { ...DEMO_PROJECT.client, name: overrides.title.split(':')[0] ?? overrides.title },
  };
}

/** The files are real, so the player has something to load. */
function demoVideo(title: string, file: string): Omit<Video, 'id' | 'client'> {
  return {
    file,
    title,
    description: 'Demo video.',
    poster: mobile,
    aspect: 'portrait',
    durationSeconds: 45,
    addedAt: new Date('2026-12-29'),
  };
}

/** A video without a project. */
export const DEMO_VIDEOS: readonly Video[] = [
  { id: 'demo-barber', client: 'Demo Barber', ...demoVideo('Barbershop promo', 'limont.mp4') },
];

export const DEMO_WORK: readonly Project[] = [
  demo({
    title: 'Demo Shop: a small website',
    slug: 'demo-shop',
    cardDescription: 'Online shop information',
    type: 'website',
    services: ['website-development'],
    format: 'short',
    featured: false,
    order: 5,
    year: 2026,
    stack: ['Astro', 'CSS'],
    thumb: mobile,
    thumbAlt: 'Demo shop home page on a phone',
  }),
  demo({
    title: 'Demo Booking: reservations in one app',
    slug: 'demo-booking',
    cardDescription: 'Online reservations',
    featured: true,
    order: 2,
    year: 2025,
    thumb: calendar,
    thumbAlt: 'Demo booking calendar',
  }),
  demo({
    title: 'Demo Reel: a promo video',
    slug: 'demo-reel',
    cardDescription: 'Product promo video',
    type: 'video',
    services: ['promo-videos'],
    format: 'short',
    featured: false,
    order: 6,
    year: 2024,
    stack: ['After Effects'],
    youtubeId: 'aqz-KE-bpKQ',
    thumb: poster,
    thumbAlt: 'Demo video poster',
  }),
  demo({
    title: 'Demo Clinic: one place for every appointment',
    slug: 'demo-clinic',
    services: ['web-app-development', 'website-development'],
    videos: [demoVideo('Clinic promo', 'kp-bau.mp4')],
  }),
  demo({
    title: 'Demo Studio: a portfolio website',
    slug: 'demo-studio',
    cardDescription: 'Portfolio and client inquiries',
    type: 'website',
    services: ['website-development'],
    format: 'short',
    featured: false,
    order: 4,
    year: 2025,
    stack: ['WordPress'],
    thumb: mobile,
    thumbAlt: 'Demo studio page on a phone',
  }),
];

/** Slugs in the order the listing must show them: featured (newest first), then by year. */
export const DEMO_WORK_ORDER = [
  'demo-clinic',
  'demo-booking',
  'demo-shop',
  'demo-studio',
  'demo-reel',
] as const;
