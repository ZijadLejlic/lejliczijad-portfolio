// Primary navigation (prd.md §5, §6.6). One list for the header (P1.LAY.03), the mobile menu
// (P1.LAY.05) and anything else that shows the main links, so they never drift apart.
// Paths are the final URLs from the site map; builtLinks() hides a link until its page exists.

export interface NavLink {
  label: string;
  /** Root-relative path, no trailing slash. */
  href: string;
}

const COMMON_NAV: readonly NavLink[] = [
  { label: 'Work', href: '/work' },
  { label: 'Services', href: '/services' },
  { label: 'About', href: '/about' },
  { label: 'Process', href: '/process' },
];
const BLOG_LINK: NavLink = { label: 'Blog', href: '/blog' };
const ESTIMATE_LINK: NavLink = { label: 'Estimate', href: '/estimate' };

// P4.REF.05: keep Blog in the footer until there are published articles.
export const PRIMARY_NAV: readonly NavLink[] = [...COMMON_NAV, ESTIMATE_LINK];

/** The one call to action in the header: leads to the Cal.com facade on /contact (prd.md §4, F1). */
export const HEADER_CTA: NavLink = { label: 'Book a call', href: '/contact' };

/** Accessible name of the main navigation landmark. */
export const PRIMARY_NAV_LABEL = 'Primary';

/** The same links inside the mobile menu: a landmark name must be unique on the page (WCAG 2.2, ARIA11). */
export const MOBILE_NAV_LABEL = 'Mobile';

// Footer (P1.LAY.06, prd.md §5). Keep the existing order independently of the header; legal
// pages get their own row. builtLinks() hides any pages that are not built yet.

export const FOOTER_NAV: readonly NavLink[] = [
  ...COMMON_NAV,
  BLOG_LINK,
  { label: 'Lab', href: '/lab' },
  ESTIMATE_LINK,
  { label: 'Resume', href: '/resume' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Free guide', href: '/guide/web-app-cost' },
  { label: 'Contact', href: '/contact' },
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
