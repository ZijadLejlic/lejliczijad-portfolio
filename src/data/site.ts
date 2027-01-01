// Single source of truth for site-wide facts (prd.md §6.7, tech.md §5.3). Name, URL, email,
// social links, availability, timezone and Cal.com links live only here; everything else imports
// them. Config files that repeat them (cloudflare.config.ts, .env.example, .dev.vars.example) are
// kept in sync by tests/unit/data/site.test.ts.

import { inLocale, type SiteLocale } from '../lib/i18n.ts';

export type AvailabilityStatus = 'available' | 'limited' | 'booked';

/** Month in `YYYY-MM` form, e.g. `2027-01`. */
export type YearMonth = `${number}-${number}`;

export interface Availability {
  status: AvailabilityStatus;
  /**
   * `available`: the month new projects can start (omit if right away).
   * `booked`: the month the calendar opens again. Ignored for `limited`.
   */
  from?: YearMonth;
}

export interface SocialLinks {
  linkedin?: string;
  github?: string;
  youtube?: string;
  clutch?: string;
  google?: string;
}

export interface Site {
  name: string;
  url: string;
  email: string;
  jobTitle: string;
  /** IANA zone for the live clock (CET/CEST) and date formatting. */
  timezone: string;
  availability: Availability;
  cal: { intro: string; consultation: string };
  /** Missing profiles are left out; components render only the links that exist. */
  social: SocialLinks;
  /** If missing, the "Meet me" button is hidden (P1.HOME.03). */
  introVideoYoutubeId?: string;
  /** True until the real face scan replaces the placeholder head (P1.FACE.02, P1.FACE.11). */
  facePlaceholder: boolean;
}

export const site: Site = {
  name: 'Zijad Lejlić',
  url: 'https://lejliczijad.com',
  email: 'support@lejliczijad.com',
  jobTitle: 'Full-Stack Developer',
  timezone: 'Europe/Sarajevo',
  // Confirmed by Zijad on 2026-11-26: available now, no start month.
  availability: { status: 'available' },
  // Event types from P0.ACC.04 and P0.ACC.05.
  cal: {
    intro: 'https://cal.com/lejliczijad/intro-15',
    consultation: 'https://cal.com/lejliczijad/consultation-45',
  },
  // From Zijad on 2026-12-22. No Clutch or Google Business profile yet (P0.ACC.10–11).
  social: {
    linkedin: 'https://www.linkedin.com/in/zijad-lejlic-7563a728a',
    github: 'https://github.com/ZijadLejlic',
    // No youtube on purpose: videos are only embedded, the channel is not linked (prd.md §13).
  },
  // The real scan replaced the placeholder head (P1.FACE.11).
  facePlaceholder: false,
};

/** `From` header for transactional email (tech.md §10); also the MAIL_FROM Worker var. */
export const MAIL_FROM = `${site.name} <${site.email}>`;

/** Not from Intl: workerd, which renders the pages, has no Bosnian dates. */
const MONTHS_BS = [
  'januar',
  'februar',
  'mart',
  'april',
  'maj',
  'juni',
  'juli',
  'august',
  'septembar',
  'oktobar',
  'novembar',
  'decembar',
] as const;

function formatMonth(month: YearMonth, locale: SiteLocale): string {
  const [year, monthIndex] = month.split('-').map(Number);
  if (!year || !monthIndex || monthIndex < 1 || monthIndex > 12) {
    throw new Error(`Invalid availability month "${month}", expected YYYY-MM.`);
  }
  if (locale === 'bs') return `${MONTHS_BS[monthIndex - 1]} ${year}.`;
  const format = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return format.format(new Date(Date.UTC(year, monthIndex - 1, 1)));
}

/** Badge text (prd.md §6.7), e.g. "Available for new projects — January 2027". */
export function availabilityLabel(availability: Availability, locale: SiteLocale = 'en'): string {
  const month = availability.from && formatMonth(availability.from, locale);
  switch (availability.status) {
    case 'available': {
      const label = inLocale(locale, 'Available for new projects', 'Dostupan za nove projekte');
      return month ? `${label} — ${month}` : label;
    }
    case 'limited':
      return inLocale(locale, 'Limited availability', 'Ograničena dostupnost');
    case 'booked': {
      const label = inLocale(locale, 'Fully booked', 'Popunjen');
      return month ? `${label} ${inLocale(locale, 'until', 'do')} ${month}` : label;
    }
  }
}
