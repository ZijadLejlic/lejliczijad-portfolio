// Primary navigation (prd.md §5, §6.6). One list for the header (P1.LAY.03), the mobile menu
// (P1.LAY.05) and anything else that shows the main links, so they never drift apart.
// Paths are the final URLs from the site map; builtLinks() hides a link until its page exists.
// The lists below are the English site; the functions at the end give them in the page's language.
import { inLocale, localHref, localLink, type LocalLink, type SiteLocale } from '@/lib/i18n';

export interface NavLink extends LocalLink {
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

// Bosnian pages (P5.UP.25). The main menu has only the pages that exist in Bosnian; the footer also
// leads to the rest of the site, marked as English.

const NAV_LABELS_BS: Readonly<Record<string, string>> = {
  '/work': 'Radovi',
  '/services': 'Usluge',
  '/contact': 'Kontakt',
  '/about': 'O meni',
  '/process': 'Proces',
  '/blog': 'Blog',
  '/lab': 'Eksperimenti',
  '/estimate': 'Procjena cijene',
  '/resume': 'CV',
  '/faq': 'Česta pitanja',
  '/guide/web-app-cost': 'Besplatni vodič',
  '/privacy': 'Privatnost',
  '/impressum': 'Impressum',
  '/terms': 'Uslovi korištenja',
};

const PRIMARY_PATHS_BS = ['/work', '/services', '/about', '/process', '/estimate'];

function localNav(links: readonly NavLink[], locale: SiteLocale): readonly NavLink[] {
  if (locale === 'en') return links;
  return links.map(({ label, href }) =>
    localLink({ label: NAV_LABELS_BS[href] ?? label, href }, locale),
  );
}

export function primaryNav(locale: SiteLocale): readonly NavLink[] {
  if (locale === 'en') return PRIMARY_NAV;
  return localNav(
    FOOTER_NAV.filter(({ href }) => PRIMARY_PATHS_BS.includes(href)),
    locale,
  );
}

/** Pages in the visitor's language come first. */
export function footerNav(locale: SiteLocale): readonly NavLink[] {
  const links = localNav(FOOTER_NAV, locale);
  return [...links.filter((link) => !link.hreflang), ...links.filter((link) => link.hreflang)];
}

export function legalNav(locale: SiteLocale): readonly NavLink[] {
  return localNav(LEGAL_NAV, locale);
}

export function headerCta(locale: SiteLocale): NavLink {
  return {
    label: inLocale(locale, HEADER_CTA.label, 'Zakažite poziv'),
    href: localHref(HEADER_CTA.href, locale),
  };
}

/** Accessible names of the navigation landmarks; each must be unique on the page. */
export function navLabels(locale: SiteLocale) {
  return inLocale(
    locale,
    {
      primary: PRIMARY_NAV_LABEL,
      mobile: MOBILE_NAV_LABEL,
      footer: FOOTER_NAV_LABEL,
      legal: LEGAL_NAV_LABEL,
      social: SOCIAL_NAV_LABEL,
    },
    {
      primary: 'Glavna navigacija',
      mobile: 'Mobilna navigacija',
      footer: 'Navigacija u podnožju',
      legal: 'Pravne informacije',
      social: 'Društvene mreže',
    },
  );
}
