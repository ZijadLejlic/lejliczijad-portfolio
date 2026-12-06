// Focus after a client-side navigation (P1.LAY.09, prd.md §6.4).
//
// A full page load starts the screen reader at the top of the new document. A router swap does
// not: the old, focused element is gone, focus falls back to <body>, and the next Tab or reading
// command restarts from the top of the page header. So after every swap we move focus to the new
// page's <h1> (or <main> when a page has none), which also anchors keyboard and VoiceOver reading
// at the content. The spoken "new page" announcement is Astro's own `aria-live="assertive"`
// region, which <ClientRouter /> fills with the document title after each navigation; we do not
// add a second one, because two live regions would announce every page twice.
import { MAIN_CONTENT_ID } from './skip-link';

/** Fired by the router once the new document is in place, before its scripts have run. */
export const AFTER_SWAP_EVENT = 'astro:after-swap';
/** Fired on the first load and after every client-side navigation. */
export const PAGE_LOAD_EVENT = 'astro:page-load';

/** The slice of an element this module needs; real elements satisfy it. */
export interface FocusableElement {
  hasAttribute(name: string): boolean;
  setAttribute(name: string, value: string): void;
  focus(options?: FocusOptions): void;
}

/** The slice of a document this module needs. */
export interface FocusRoot {
  querySelector(selector: string): FocusableElement | null;
  getElementById(id: string): FocusableElement | null;
}

/** `<h1>` of the page content first, then any `<h1>`, then `<main>`. */
export function pickFocusTarget(root: FocusRoot): FocusableElement | null {
  return (
    root.querySelector(`#${MAIN_CONTENT_ID} h1`) ??
    root.querySelector('h1') ??
    root.getElementById(MAIN_CONTENT_ID)
  );
}

/**
 * Moves focus to the new page's heading. Returns whether focus moved.
 *
 * A URL with a hash that points at an element on the new page is a request to land there, so the
 * browser's own anchor jump wins and we leave focus alone. The scroll position is never touched:
 * the router has already scrolled to the top, or restored the position on Back and Forward.
 */
export function moveFocusToPage(root: FocusRoot, hash: string): boolean {
  const id = hash.startsWith('#') ? decodeFragment(hash.slice(1)) : '';
  if (id !== '' && root.getElementById(id)) return false;

  const target = pickFocusTarget(root);
  if (!target) return false;
  // Headings are not focusable by default; -1 makes them focusable by script but not by Tab.
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  return true;
}

function decodeFragment(fragment: string): string {
  try {
    return decodeURIComponent(fragment);
  } catch {
    // A malformed escape cannot match an id, so treat the fragment as literal text.
    return fragment;
  }
}

/**
 * Listens for navigations. The swap marks that a navigation happened (`astro:page-load` alone also
 * fires for the first full load, where the browser already handles focus), and the page-load that
 * follows moves focus once the new page's scripts and the transition callbacks have run.
 * Returns a function that removes the listeners.
 */
export function initRouteFocus(
  target: EventTarget = document,
  root: FocusRoot = document,
  getHash: () => string = () => window.location.hash,
): () => void {
  let navigated = false;

  const onSwap = (): void => {
    navigated = true;
  };
  const onLoad = (): void => {
    if (!navigated) return;
    navigated = false;
    moveFocusToPage(root, getHash());
  };

  target.addEventListener(AFTER_SWAP_EVENT, onSwap);
  target.addEventListener(PAGE_LOAD_EVENT, onLoad);
  return () => {
    target.removeEventListener(AFTER_SWAP_EVENT, onSwap);
    target.removeEventListener(PAGE_LOAD_EVENT, onLoad);
  };
}
