// Primary navigation (prd.md §5, §6.6). One list for the header (P1.LAY.03), the mobile menu
// (P1.LAY.05) and anything else that shows the main links, so they never drift apart.
// Paths are the final URLs from the site map; some pages ship in later tasks (Process in P2.PAGES.01,
// Services in P2.SRV.01, Blog in P2.BLOG.01), so a link can lead to a 404 until its page exists.

export interface NavLink {
  label: string;
  /** Root-relative path, no trailing slash. */
  href: string;
}

export const PRIMARY_NAV: readonly NavLink[] = [
  { label: 'Work', href: '/work' },
  { label: 'Services', href: '/services' },
  { label: 'About', href: '/about' },
  { label: 'Process', href: '/process' },
  { label: 'Blog', href: '/blog' },
];

/** The one call to action in the header: leads to the Cal.com facade on /contact (prd.md §4, F1). */
export const HEADER_CTA: NavLink = { label: 'Book a call', href: '/contact' };

/** Accessible name of the main navigation landmark. */
export const PRIMARY_NAV_LABEL = 'Primary';

/** The same links inside the mobile menu: a landmark name must be unique on the page (WCAG 2.2, ARIA11). */
export const MOBILE_NAV_LABEL = 'Mobile';

// Footer (P1.LAY.06, prd.md §5). Secondary pages sit next to the primary links; legal pages get
// their own row. Several of these pages ship in later tasks, so a link can lead to a 404 until then.

export const FOOTER_NAV: readonly NavLink[] = [
  { label: 'Lab', href: '/lab' },
  { label: 'Estimate', href: '/estimate' },
  { label: 'Resume', href: '/resume' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Free guide', href: '/guide/web-app-cost' },
];

export const LEGAL_NAV: readonly NavLink[] = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Impressum', href: '/impressum' },
  { label: 'Terms', href: '/terms' },
];

/** Accessible names of the footer landmarks. */
export const FOOTER_NAV_LABEL = 'Footer';
export const LEGAL_NAV_LABEL = 'Legal';
export const SOCIAL_NAV_LABEL = 'Social profiles';
