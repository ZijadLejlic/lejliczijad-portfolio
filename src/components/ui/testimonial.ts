// Pure rules for TestimonialCard and TestimonialSlider (P1.DS.15): what a testimonial needs, how
// its small print reads, and which slides are in view. No DOM, so unit tests cover all of it.

import {
  QUOTE_MAX,
  RATING_MAX,
  RATING_MIN,
  type TESTIMONIAL_LANGUAGES,
  type TESTIMONIAL_SOURCES,
} from '@/content/schemas/testimonials';

import { inLocale, type SiteLocale } from '@/lib/i18n';

export { QUOTE_MAX };

export type TestimonialLanguage = (typeof TESTIMONIAL_LANGUAGES)[number];

export type TestimonialSource = (typeof TESTIMONIAL_SOURCES)[number];

/** Root of a slider; the controller finds sliders through it. */
export const SLIDER_ATTR = 'data-testimonial-slider';
/** The scrolling row of slides. */
export const SLIDER_TRACK_ATTR = 'data-testimonial-track';
/** One slide, a direct child of the track. */
export const SLIDER_SLIDE_ATTR = 'data-testimonial-slide';
/** The bar with the buttons and the position text; hidden until the controller runs. */
export const SLIDER_BAR_ATTR = 'data-testimonial-bar';
/** The live region with the position text ("Testimonials 1–2 of 5"). */
export const SLIDER_STATUS_ATTR = 'data-testimonial-status';
export const SLIDER_PREV_ATTR = 'data-testimonial-prev';
export const SLIDER_NEXT_ATTR = 'data-testimonial-next';
/** `static` (native scrolling only) or `interactive` (buttons and position text on). */
export const SLIDER_STATE_ATTR = 'data-state';

export interface TestimonialInput {
  quote: string;
  author: string;
  role: string;
  company: string;
  rating?: number;
  /** Where the review was first published; `direct` (sent to me) is not worth mentioning. */
  source?: TestimonialSource;
  /** Language of `quote`; `en` when missing. */
  lang?: TestimonialLanguage;
  /** English translation, shown before the original when `lang` is not `en`. */
  quoteEn?: string;
}

/** The author's role in the language of the page; an unknown one stays as it is. */
export function testimonialRole(role: string, locale: SiteLocale): string {
  return inLocale(locale, role, role === 'Owner' ? 'Vlasnik' : role);
}

/** Label above the English translation. */
export const TRANSLATION_LABEL = 'English translation';

const SOURCE_LABELS: Record<TestimonialSource, string | undefined> = {
  direct: undefined,
  clutch: 'Clutch review',
  google: 'Google review',
};

function requireText(name: string, value: string): string {
  const text = value.trim();
  if (!text) throw new Error(`Testimonial: ${name} is required and cannot be empty.`);
  return text;
}

/**
 * Checks a testimonial and returns it trimmed. The quote is shown verbatim, so it is never cut or
 * reworded here; one that is too long fails the build instead (prd.md §13, 2026-11-24).
 */
export function validateTestimonial<T extends TestimonialInput>(input: T): T {
  const quote = requireText('quote', input.quote);
  if (quote.length > QUOTE_MAX) {
    throw new Error(`Testimonial: quote must be ${QUOTE_MAX} characters or fewer.`);
  }
  if (input.rating !== undefined) {
    const { rating } = input;
    if (!Number.isInteger(rating) || rating < RATING_MIN || rating > RATING_MAX) {
      throw new Error(`Testimonial: rating must be a whole number ${RATING_MIN}–${RATING_MAX}.`);
    }
  }
  const lang = input.lang ?? 'en';
  let quoteEn: string | undefined;
  if (lang !== 'en') {
    quoteEn = requireText('quoteEn', input.quoteEn ?? '');
  } else if (input.quoteEn !== undefined) {
    throw new Error('Testimonial: quoteEn is only for quotes that are not in English.');
  }
  return {
    ...input,
    quote,
    ...(quoteEn === undefined ? {} : { quoteEn }),
    author: requireText('author', input.author),
    role: requireText('role', input.role),
    company: requireText('company', input.company),
  };
}

/** Small print above the quote ("Rated 5 out of 5 · Clutch review"), or undefined when empty. */
export function testimonialMeta(
  input: Pick<TestimonialInput, 'rating' | 'source'>,
): string | undefined {
  const parts: string[] = [];
  if (input.rating !== undefined) parts.push(`Rated ${input.rating} out of ${RATING_MAX}`);
  const source = input.source ? SOURCE_LABELS[input.source] : undefined;
  if (source) parts.push(source);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/** Name of one slide for assistive tech ("2 of 5"); the role says it is a slide. */
export function slideLabel(index: number, total: number, locale: SiteLocale = 'en'): string {
  return `${index + 1} ${inLocale(locale, 'of', 'od')} ${total}`;
}

/** Where the slides sit in the track, in CSS px, measured from the track's left edge. */
export interface SlideBox {
  left: number;
  width: number;
}

export interface VisibleRange {
  first: number;
  last: number;
}

/** Slack for sub-pixel rounding when comparing scroll positions. */
const EDGE_TOLERANCE_PX = 2;

/**
 * Slides that are fully in view. When none is (a slide wider than the view, mid-scroll), the one
 * nearest the left edge counts, so there is always a position to report.
 */
export function visibleRange(
  slides: readonly SlideBox[],
  scrollLeft: number,
  viewportWidth: number,
): VisibleRange {
  if (slides.length === 0) return { first: 0, last: 0 };
  const right = scrollLeft + viewportWidth;
  let first = -1;
  let last = -1;
  slides.forEach((slide, index) => {
    const inView =
      slide.left >= scrollLeft - EDGE_TOLERANCE_PX &&
      slide.left + slide.width <= right + EDGE_TOLERANCE_PX;
    if (!inView) return;
    if (first === -1) first = index;
    last = index;
  });
  if (first !== -1) return { first, last };
  const nearest = nearestSlide(slides, scrollLeft);
  return { first: nearest, last: nearest };
}

/** Index of the slide whose left edge is closest to `scrollLeft`. */
export function nearestSlide(slides: readonly SlideBox[], scrollLeft: number): number {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  slides.forEach((slide, index) => {
    const distance = Math.abs(slide.left - scrollLeft);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

/** Position text for the live region: "Testimonial 2 of 5" or "Testimonials 1–2 of 5". */
export function statusText(
  { first, last }: VisibleRange,
  total: number,
  locale: SiteLocale = 'en',
): string {
  return first === last
    ? `${inLocale(locale, 'Testimonial', 'Izjava')} ${slideLabel(first, total, locale)}`
    : `${inLocale(locale, 'Testimonials', 'Izjave')} ${first + 1}–${slideLabel(last, total, locale)}`;
}

export interface ScrollEdges {
  atStart: boolean;
  atEnd: boolean;
}

/** Whether the track is scrolled all the way to one side, for the buttons' disabled state. */
export function scrollEdges(
  scrollLeft: number,
  viewportWidth: number,
  scrollWidth: number,
): ScrollEdges {
  return {
    atStart: scrollLeft <= EDGE_TOLERANCE_PX,
    atEnd: scrollLeft + viewportWidth >= scrollWidth - EDGE_TOLERANCE_PX,
  };
}

/** True when the slides do not all fit, so the buttons have something to do. */
export function overflows(viewportWidth: number, scrollWidth: number): boolean {
  return scrollWidth > viewportWidth + EDGE_TOLERANCE_PX;
}

/**
 * Slide to scroll to for a button press, one step from where the track is now. The caller keeps
 * the target in range; scrolling to the same slide is a no-op.
 */
export function targetSlide(
  slides: readonly SlideBox[],
  scrollLeft: number,
  direction: -1 | 1,
): number {
  const current = nearestSlide(slides, scrollLeft);
  return Math.min(slides.length - 1, Math.max(0, current + direction));
}
