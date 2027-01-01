// Cal.com booking facade (P1.CONT.02, prd.md §7.10). The call cards on /contact and every "Book a
// call" button (P5.UP.03) are plain links until the visitor clicks one: only then a dialog opens and
// an iframe with the booking page is created, so nothing is requested from Cal.com before that click
// (NFR-08). Without JS, or for a ctrl/cmd/middle click, the link does what it says: a card opens
// Cal.com in a new tab, a button goes to /contact.
import { site } from '@/data/site';
import { inLocale, type SiteLocale, type Translation } from '@/lib/i18n';

/**
 * Marks a link that opens the embed instead of navigating. Its value is the booking page; empty
 * means the link's own href is the booking page.
 */
export const CAL_EMBED_ATTR = 'data-cal-embed';
/** Accessible name of the iframe, set on the same link (the call type). */
export const CAL_EMBED_TITLE_ATTR = 'data-cal-embed-title';
/** Marks the element the iframe is put into. */
export const CAL_EMBED_SLOT_ATTR = 'data-cal-embed-slot';
/** Marks the "open on Cal.com" link in the dialog footer. */
export const CAL_EMBED_FALLBACK_ATTR = 'data-cal-embed-fallback';

export const CAL_EMBED = {
  modalId: 'cal-booking',
  title: 'Book a call',
  description: 'Pick a time that works for you. Times are shown in your own time zone.',
  closeLabel: 'Close booking calendar',
  fallbackLabel: 'Open on Cal.com instead',
  loading: 'Loading the calendar…',
} as const;

const CAL_EMBED_BS: Translation<typeof CAL_EMBED> = {
  modalId: CAL_EMBED.modalId,
  title: 'Zakažite poziv',
  description: 'Izaberite termin koji vam odgovara. Vrijeme je prikazano u vašoj vremenskoj zoni.',
  closeLabel: 'Zatvorite kalendar',
  fallbackLabel: 'Radije otvorite na Cal.com',
  loading: 'Kalendar se učitava…',
};

export function calEmbedCopy(locale: SiteLocale) {
  return inLocale(locale, CAL_EMBED, CAL_EMBED_BS);
}

/** Spread on a "Book a call" button: a click opens the 15-minute intro calendar on this page. */
export const BOOK_CALL_ATTRS = {
  [CAL_EMBED_ATTR]: site.cal.intro,
  [CAL_EMBED_TITLE_ATTR]: 'Intro call booking calendar',
} as const;

/** `BOOK_CALL_ATTRS` with the calendar named in the language of the page. */
export function bookCallAttrs(locale: SiteLocale) {
  return {
    ...BOOK_CALL_ATTRS,
    [CAL_EMBED_TITLE_ATTR]: inLocale(
      locale,
      BOOK_CALL_ATTRS[CAL_EMBED_TITLE_ATTR],
      'Kalendar za uvodni poziv',
    ),
  };
}

/** The only host the iframe may point at (tech.md §13.3: frame-src allows cal.com). */
export const CAL_HOST = 'cal.com';

/**
 * Booking page URL for the iframe: the event type from site.ts in the dark theme. `null` for
 * anything that is not an https cal.com URL, so a wrong link can never become an iframe.
 */
export function calEmbedUrl(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== CAL_HOST) return null;
  url.searchParams.set('theme', 'dark');
  return url.toString();
}
