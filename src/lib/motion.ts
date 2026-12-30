// Scroll animations (P1.HOME.11, tech.md §8): the attribute contract and the pure rules. Sections
// opt in with an attribute; src/lib/motion-controller.ts loads GSAP only on pages that have one,
// and only without reduced motion.
//
// The contract, in one place so no section has to know GSAP:
// - `data-reveal="fade"`: the element fades and rises once, when it first scrolls into view.
// - `data-reveal="stagger"`: the same, one direct child after another (cards, list items).
// - `data-reveal="words"`: a heading, word by word (GSAP SplitText; plain text again afterwards).
// - `data-scroll-out`: parallax while its section scrolls away (transform only, never opacity, so
//   text keeps AA contrast at every scroll position).
//
// The page is complete without any of this: the hidden start state is set by JS, never by CSS, so
// without JS, with reduced motion and in print every element is simply there.

export const REVEAL_ATTRIBUTE = 'data-reveal';
/** Set while an element waits for its reveal (`pending`) and after it (`done`). For tests. */
export const REVEAL_STATE_ATTRIBUTE = 'data-reveal-state';
export const SCROLL_OUT_ATTRIBUTE = 'data-scroll-out';

export const REVEAL_KINDS = ['fade', 'stagger', 'words'] as const;
export type RevealKind = (typeof REVEAL_KINDS)[number];

/** GSAP is loaded and animations run only while this matches (tech.md §6.5). */
export const MOTION_ALLOWED_QUERY = '(prefers-reduced-motion: no-preference)';

/** Length of one element's reveal. */
export const REVEAL_DURATION_S = 0.32;
/** Total delay spread across the items of a stagger or a split heading, however many there are. */
export const REVEAL_STAGGER_S = 0.08;
/** prd.md §6.5: an animation never hides content for longer than this once it starts. */
export const REVEAL_MAX_S = 0.6;
/** How far an element rises while it fades in, in px (small: a hint of movement, not a slide). */
export const REVEAL_DISTANCE_PX = 16;
/** Words rise by a share of their own height, so the movement scales with the heading size. */
export const REVEAL_WORD_DISTANCE_PERCENT = 40;
/**
 * The reveal starts when the element's top passes this line (share of the viewport height from
 * the top). `clamp()` keeps the start inside the scrollable range, so an element near the end of a
 * short page still reveals.
 */
export const REVEAL_START = 'clamp(top 88%)';
/**
 * An element whose top is already above this line (share of the viewport height) when its reveal
 * starts was reached by a jump (anchor, End key, scrollbar), not by scrolling. It is shown at once,
 * so nobody waits for text in the middle of the screen. Normal scrolling never crosses the distance
 * between REVEAL_START and this line in one frame, so it always gets the whole animation.
 */
export const REVEAL_JUMP_LINE = 0.6;
/**
 * The title of the flight (P1.FX.24): how small its words start (far away), how much larger than
 * its place the title gets in the tunnel, and the blur its words fade in from.
 */
export const FLIGHT_WORD_SCALE = 0.3;
export const FLIGHT_TITLE_SCALE = 1.5;
export const FLIGHT_WORD_BLUR_PX = 12;
/** Shares of the flight: how long one word grows, and how long the last word waits for its turn. */
export const FLIGHT_WORD_SHARE = 0.3;
export const FLIGHT_WORDS_WAIT = 0.15;
/** Hero parallax: the copy moves up by this share of the viewport over its section's exit. */
export const SCROLL_OUT_SHIFT = 0.12;

export type RevealAttributes = Record<typeof REVEAL_ATTRIBUTE, RevealKind>;

/** True when a reveal starts so far up the screen that only a scroll jump can have caused it. */
export function isScrollJump(top: number, viewportHeight: number): boolean {
  return top < viewportHeight * REVEAL_JUMP_LINE;
}

/** Attributes a component spreads on an element to reveal it on scroll. */
export function revealAttributes(kind: RevealKind = 'fade'): RevealAttributes {
  return { [REVEAL_ATTRIBUTE]: kind };
}

/** Attributes for the parallax-on-exit effect (the hero copy). */
export function scrollOutAttributes(): Record<typeof SCROLL_OUT_ATTRIBUTE, ''> {
  return { [SCROLL_OUT_ATTRIBUTE]: '' };
}

/** Reads the attribute value; an empty value means `fade`, an unknown one means no animation. */
export function parseReveal(value: string | null): RevealKind | null {
  if (value === null) return null;
  if (value === '') return 'fade';
  return (REVEAL_KINDS as readonly string[]).includes(value) ? (value as RevealKind) : null;
}

/**
 * Only elements that start below the first screen are ever hidden. Anything the visitor can
 * already see (the LCP heading of every page included) stays as it is, so the reveal can never
 * delay LCP or make visible text blink out.
 */
export function startsBelowFold(top: number, viewportHeight: number): boolean {
  return top >= viewportHeight;
}
