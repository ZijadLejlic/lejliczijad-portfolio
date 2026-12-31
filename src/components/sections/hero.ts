// Approved hero copy (P5.UP.01, from Zijad's upgrade plan of 2026-12-30).
// Change copy only with Zijad’s approval.
import type { NavLink } from '@/data/nav';

import { SELECTED_WORK_ID } from './selected-work';

export interface HeroCopy {
  title: string;
  lead: string;
  /** Main CTA, before Book a call: jumps to the projects further down Home. */
  primary: NavLink;
}

export const HERO_COPY: HeroCopy = {
  title: 'Custom software for businesses that outgrew spreadsheets.',
  lead: 'I design and build web apps and websites that replace paper, Excel and chat threads. One developer, from first call to launch.',
  primary: { label: 'View work', href: `#${SELECTED_WORK_ID}` },
};

/** Home `<title>` (tech.md §12.1) and meta description (variant B). */
export const HOME_META = {
  title: 'Zijad Lejlić — Full-Stack Developer for Web Apps & Websites',
  description:
    'Full-stack developer Zijad Lejlić builds web apps, websites and promo videos. Work directly with one developer, from the first call through launch and support.',
} as const;
