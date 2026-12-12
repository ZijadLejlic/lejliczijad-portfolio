// Pure helpers for Header (P1.LAY.03): which nav link marks the current page. Kept out of the
// component so the rules are unit-tested without rendering.

/** `page`: this exact page. `true`: a page inside this link's section (a case study under Work). */
export type NavCurrent = 'page' | 'true' | undefined;

/**
 * Canonical form of a path for comparison: no query, fragment, `index.html`, `.html` or trailing
 * slash. With `build.format: 'file'` the build-time pathname arrives as `/about.html`.
 */
export function normalizePath(path: string): string {
  const bare = path.split(/[?#]/)[0] ?? '';
  const trimmed = bare.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  const withoutSlash = trimmed.length > 1 ? trimmed.replace(/\/+$/, '') : trimmed;
  return withoutSlash === '' ? '/' : withoutSlash;
}

/** Value for `aria-current` on the link to `href` while the visitor is on `currentPath`. */
export function navCurrent(currentPath: string, href: string): NavCurrent {
  const current = normalizePath(currentPath);
  const target = normalizePath(href);
  if (current === target) return 'page';
  // The home link ("/") would otherwise match every page.
  if (target !== '/' && current.startsWith(`${target}/`)) return 'true';
  return undefined;
}

// --- Scroll behavior (P1.LAY.04) -------------------------------------------------------------
// The header is transparent at the top of the page, hides when the visitor scrolls down and comes
// back when they scroll up. The decision is a pure function of the scroll position, so it is
// unit-tested without a browser; header-scroll.ts only feeds it positions and writes the result.

/** Attribute the controller finds the header by. */
export const HEADER_ATTR = 'data-site-header';
/** Attribute that carries the current {@link HeaderMode} for CSS. */
export const HEADER_STATE_ATTR = 'data-header-state';

/** `top`: at the top of the page, transparent. `shown`: visible over content. `hidden`: slid away. */
export type HeaderMode = 'top' | 'shown' | 'hidden';

/** Within this many px of the top the header counts as "at the top". */
export const HEADER_TOP_OFFSET = 8;
/** The header never hides before the page has scrolled past it. */
export const HEADER_HIDE_AFTER = 96;
/** Scrolling down this far from the last turning point hides the header. */
export const HEADER_HIDE_DELTA = 12;
/** Scrolling up this far from the last turning point shows it; smaller than hide, so it feels eager. */
export const HEADER_SHOW_DELTA = 6;

export interface HeaderScrollState {
  mode: HeaderMode;
  /** Scroll position of the last turning point (or the furthest point in the current direction). */
  anchor: number;
}

/** State for a page that has just loaded at scroll position `y`. */
export function initialHeaderState(y: number, maxY: number): HeaderScrollState {
  const position = clampScroll(y, maxY);
  return { mode: position <= HEADER_TOP_OFFSET ? 'top' : 'shown', anchor: position };
}

/**
 * iOS rubber-banding reports `scrollY` below 0 at the top and above the document end at the bottom.
 * Clamping to the real range means an overscroll bounce looks like standing still, so it can
 * neither hide nor show the header.
 */
export function clampScroll(y: number, maxY: number): number {
  return Math.min(Math.max(y, 0), Math.max(maxY, 0));
}

/** Next state after the page scrolled to `y` (`maxY` is the largest valid scroll position). */
export function nextHeaderState(
  state: HeaderScrollState,
  y: number,
  maxY: number,
): HeaderScrollState {
  const position = clampScroll(y, maxY);
  if (position <= HEADER_TOP_OFFSET) return { mode: 'top', anchor: position };
  // Just left the top: stay visible, and measure the next turn from here.
  if (state.mode === 'top') return { mode: 'shown', anchor: position };

  if (state.mode === 'shown') {
    if (position < state.anchor) return { mode: 'shown', anchor: position };
    if (position > HEADER_HIDE_AFTER && position - state.anchor >= HEADER_HIDE_DELTA) {
      return { mode: 'hidden', anchor: position };
    }
    return state;
  }

  if (position > state.anchor) return { mode: 'hidden', anchor: position };
  if (state.anchor - position >= HEADER_SHOW_DELTA) return { mode: 'shown', anchor: position };
  return state;
}

/** Forces the header visible (keyboard focus moved into it) without losing the scroll anchor. */
export function revealHeader(state: HeaderScrollState, y: number, maxY: number): HeaderScrollState {
  if (state.mode !== 'hidden') return state;
  return { mode: 'shown', anchor: clampScroll(y, maxY) };
}

// --- No duplicates next to the hero (P1.LAY.12) ---------------------------------------------
// The Home hero already shows "Book a call" and the availability badge. While the hero is on screen
// the header hides its own copies, so each element is seen once; once the hero has scrolled away
// they fade in. The CSS hides them whenever the page has a hero and the header lacks the "passed"
// attribute, so without JavaScript (where the header only exists at the top of the page) and before
// the script runs there is no flash of duplicates.

/** Put on a page hero that already shows the header's CTA and availability badge. */
export const HEADER_HERO_ATTR = 'data-header-hero';
/** Attributes for that hero element. */
export const HEADER_HERO_ATTRIBUTES = { [HEADER_HERO_ATTR]: '' } as const;
/** Set on the header while the hero is off screen; the CTA and badge show then. */
export const HEADER_HERO_PASSED_ATTR = 'data-hero-passed';

/**
 * Root margin for the observer that watches the hero: the strip under the header does not count as
 * on screen, so the copies appear once the hero has gone up behind the header.
 */
export function heroRootMargin(headerHeight: number): string {
  const inset = Math.max(0, Math.round(headerHeight));
  return `-${inset}px 0px 0px 0px`;
}
