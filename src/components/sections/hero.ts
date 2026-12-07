// Hero copy (P1.HOME.01, variant B, chosen by Zijad on 2026-12-07; docs/design/p1-home-01). Used
// verbatim; change it only with Zijad's approval.
import type { NavLink } from '@/data/nav';

export interface HeroCopy {
  title: string;
  lead: string;
  /** Second CTA next to Book a call. */
  secondary: NavLink;
}

export const HERO_COPY: HeroCopy = {
  title: 'One developer. The whole product.',
  lead: 'Full-stack developer building web apps, websites and the videos that launch them. You work with me directly, from the first call through launch and support.',
  secondary: { label: 'View work', href: '/work' },
};

/** Home `<title>` (tech.md §12.1) and meta description (variant B). */
export const HOME_META = {
  title: 'Zijad Lejlić — Full-Stack Developer for Web Apps & Websites',
  description:
    'Full-stack developer Zijad Lejlić builds web apps, websites and promo videos. Work directly with one developer, from the first call through launch and support.',
} as const;
