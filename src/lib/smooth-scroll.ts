// Smooth scroll on desktop (P1.LAY.10, tech.md §8): the rules, free of DOM and of Lenis, so they
// can be unit tested. src/lib/smooth-scroll-controller.ts applies them.
//
// Lenis smooths only the mouse wheel and trackpad. Everything else stays native: keyboard
// (Space, Page Up/Down, Home/End, arrows), Tab moving focus, `#anchor` links, find in page and the
// scrollbar. Lenis ignores native scroll while its own glide runs and would pull the page back to
// its target on the next frame, so anything native first stops the glide (`reset()`).

import type { LenisOptions } from 'lenis';

/**
 * Lenis runs only while this matches: a real mouse or trackpad (touch scrolling is already smooth
 * and native) and no request for reduced motion (tech.md §6.5).
 */
export const SMOOTH_SCROLL_QUERY =
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

/** Share of the remaining distance covered each frame (tech.md §8). */
export const SMOOTH_SCROLL_LERP = 0.1;

export const LENIS_OPTIONS = {
  lerp: SMOOTH_SCROLL_LERP,
  smoothWheel: true,
  // Touch keeps the platform's own momentum.
  syncTouch: false,
  // Lenis runs its own requestAnimationFrame only while a glide is in progress.
  autoRaf: true,
  // A scrollable box under the pointer (dialog body, code block) scrolls itself, not the page.
  allowNestedScroll: true,
  // In-page links jump natively, so the browser moves focus with them (skip link, TOC).
  anchors: false,
  // Reduced motion never gets this far (SMOOTH_SCROLL_QUERY), but a change mid-visit is handled
  // by destroying the instance, not by Lenis switching itself to instant.
  respectReducedMotion: false,
} as const satisfies LenisOptions;

/** Keys whose default action scrolls the page or moves focus somewhere that will be scrolled to. */
const SCROLL_KEYS: ReadonlySet<string> = new Set([
  ' ',
  'ArrowDown',
  'ArrowUp',
  'End',
  'Enter',
  'Home',
  'PageDown',
  'PageUp',
  'Tab',
]);

/** Find in page (Cmd/Ctrl+F, next and previous match with G) scrolls to the match. */
const FIND_KEYS: ReadonlySet<string> = new Set(['f', 'g']);

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
}

/** True when the key press is about to scroll natively, so a running glide must stop first. */
export function keyInterruptsSmoothScroll(event: KeyLike): boolean {
  if (SCROLL_KEYS.has(event.key)) return true;
  return (event.ctrlKey || event.metaKey) && FIND_KEYS.has(event.key.toLowerCase());
}

/**
 * True when following `href` from `current` only jumps to a fragment of the same page, which the
 * browser does natively (no client-side navigation event to hook into).
 */
export function isInPageHashLink(href: string, current: string): boolean {
  let target: URL;
  let page: URL;
  try {
    page = new URL(current);
    target = new URL(href, page);
  } catch {
    return false;
  }
  return (
    target.hash !== '' &&
    target.origin === page.origin &&
    target.pathname === page.pathname &&
    target.search === page.search
  );
}
