// Approved hero copy (P4.REF.02, variant A, chosen by Zijad on 2026-12-29).
// The H1 from P1.HOME.01 stays unchanged. Change copy only with Zijad’s approval.
import type { NavLink } from '@/data/nav';

export interface HeroCopy {
  title: string;
  lead: string;
  /** Second CTA next to Book a call. */
  secondary: NavLink;
}

export const HERO_COPY: HeroCopy = {
  title: 'One developer. The whole product.',
  lead: 'I build web apps that help your team track orders and inventory, and websites where customers can browse your products and request a quote.',
  secondary: { label: 'View work', href: '/work' },
};

/** Home `<title>` (tech.md §12.1) and meta description (variant B). */
export const HOME_META = {
  title: 'Zijad Lejlić — Full-Stack Developer for Web Apps & Websites',
  description:
    'Full-stack developer Zijad Lejlić builds web apps, websites and promo videos. Work directly with one developer, from the first call through launch and support.',
} as const;
