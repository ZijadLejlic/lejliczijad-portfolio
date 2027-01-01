// Demo frontmatter for the short case study harness at /_dev/case-study-short/site|video
// (P1.WORK.04). Shaped like a `projects` entry after the schema ran; demo content only: no real
// client, number or quote.
import type { CollectionEntry } from 'astro:content';

import { DEMO_PROJECT } from '../full/project';
import mobile from '../images/screen-mobile.png';
import poster from '../images/poster.png';

type Project = CollectionEntry<'projects'>['data'];

export const DEMO_SHORT_SITE: Project = {
  ...DEMO_PROJECT,
  title: 'Demo Shop: a small website',
  heading: 'Demo Shop: small website',
  slug: 'demo-shop',
  client: { name: 'Demo Shop', country: 'Demo country', industry: 'Retail (demo)' },
  type: 'website',
  format: 'short',
  featured: false,
  duration: '3 weeks (demo)',
  services: ['website-development'],
  stack: ['Astro', 'CSS'],
  cardDescription: 'Online shop information',
  summary: 'Demo summary of a small website project, shown under the title.',
  outcome: 'Demo result sentence for the summary card.',
  callQuestion: 'Want to sell online?',
  cover: mobile,
  coverAlt: 'Demo shop home page on a phone',
  thumb: mobile,
  thumbAlt: 'Demo shop thumbnail',
};

export const DEMO_SHORT_VIDEO: Project = {
  ...DEMO_SHORT_SITE,
  title: 'Demo Reel: a promo video',
  heading: 'Demo Reel: promo video',
  slug: 'demo-reel',
  cardDescription: 'Product promo video',
  client: { name: 'Demo Reel', country: 'Demo country', industry: 'Media (demo)' },
  type: 'video',
  services: ['promo-videos'],
  stack: ['After Effects'],
  liveUrl: undefined,
  youtubeId: 'aqz-KE-bpKQ',
  cover: poster,
  coverAlt: 'Demo video poster',
  thumb: poster,
  thumbAlt: 'Demo video thumbnail',
};

export const DEMO_SHORT_NEXT: Project = {
  ...DEMO_PROJECT,
  title: 'Demo Booking: the next demo project',
  heading: 'Demo Booking: reservations app',
  slug: 'demo-booking',
  client: { name: 'Demo Booking', country: 'Demo country', industry: 'Hospitality (demo)' },
  cardDescription: 'Online reservations',
};
