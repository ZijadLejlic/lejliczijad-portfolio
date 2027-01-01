// Starts and stops Lenis for the whole visit (P1.LAY.10, tech.md §8). This module is in the initial
// bundle and stays small: Lenis itself is imported only when SMOOTH_SCROLL_QUERY matches (a mouse
// or trackpad, no reduced motion), and it is destroyed again if that stops being true mid-visit.
//
// One instance lives for the whole visit: the window and <html> survive client-side navigation,
// so there is nothing per page to rebuild. What changes per navigation is the scroll position,
// which the router sets itself; Lenis only has to stop gliding before and sync after.

import type Lenis from 'lenis';

import { SCROLL_LOCK_ATTR } from '@/components/ui/modal';

import {
  LENIS_OPTIONS,
  SMOOTH_SCROLL_QUERY,
  isInPageHashLink,
  keyInterruptsSmoothScroll,
} from './smooth-scroll';

type Listener = () => void;

const scrollListeners = new Set<Listener>();
let installed = false;

function report(error: unknown): void {
  if (typeof reportError === 'function') reportError(error);
  else console.error(error);
}

/**
 * Calls `listener` in the same frame Lenis moves the page (ScrollTrigger.update, so scrubbed
 * animations do not lag a frame behind). Without Lenis it is simply never called and the native
 * `scroll` event does the job. Returns the unsubscribe function.
 */
export function onSmoothScroll(listener: Listener): () => void {
  scrollListeners.add(listener);
  return () => {
    scrollListeners.delete(listener);
  };
}

/** Wires one Lenis instance to the page. Returns the function that undoes all of it. */
function attach(lenis: Lenis): () => void {
  const root = document.documentElement;
  const abort = new AbortController();
  const { signal } = abort;

  // Something native is about to scroll the page: stop the glide so the next frame does not pull
  // the page back to where the wheel was heading.
  const interrupt = (): void => {
    if (lenis.isScrolling === 'smooth') lenis.reset();
  };

  lenis.on('scroll', () => {
    // Lenis also emits on native scroll, reset and resize. ScrollTrigger already handles those.
    if (lenis.isScrolling !== 'smooth') return;
    for (const listener of scrollListeners) listener();
  });

  document.addEventListener(
    'keydown',
    (event) => {
      if (keyInterruptsSmoothScroll(event)) interrupt();
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'click',
    (event) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (link instanceof HTMLAnchorElement && isInPageHashLink(link.href, location.href)) {
        interrupt();
      }
    },
    { capture: true, signal },
  );
  // A press on the scrollbar or anywhere on the page takes over from the wheel.
  document.addEventListener('pointerdown', interrupt, { capture: true, signal });
  window.addEventListener('popstate', interrupt, { signal });

  // The router scrolls to the top (or restores the position on Back) right before after-swap.
  // Stop gliding when a navigation starts, and sync to wherever the router left the page.
  document.addEventListener('astro:before-preparation', () => lenis.reset(), { signal });
  document.addEventListener(
    'astro:after-swap',
    () => {
      lenis.reset();
      lenis.resize();
    },
    { signal },
  );

  // An open dialog locks the page (modal-controller.ts). Overflow hidden does not stop a script
  // from scrolling the window, so Lenis has to stop too; a scrollable dialog body still scrolls
  // natively (allowNestedScroll).
  const syncLock = (): void => {
    if (root.hasAttribute(SCROLL_LOCK_ATTR)) lenis.stop();
    else lenis.start();
  };
  const lock = new MutationObserver(syncLock);
  lock.observe(root, { attributes: true, attributeFilter: [SCROLL_LOCK_ATTR] });
  syncLock();

  return () => {
    abort.abort();
    lock.disconnect();
    lenis.destroy();
  };
}

/** Registers smooth scroll once per visit; later calls do nothing. */
export function installSmoothScroll(): void {
  if (installed) return;
  installed = true;

  const query = window.matchMedia(SMOOTH_SCROLL_QUERY);
  let detach: (() => void) | null = null;
  // Bumped on every start and stop, so a Lenis chunk that arrives after the query stopped
  // matching (or after a newer start) is thrown away.
  let generation = 0;

  const stop = (): void => {
    generation += 1;
    detach?.();
    detach = null;
  };

  const start = (): void => {
    if (detach) return;
    generation += 1;
    const current = generation;
    import('lenis')
      .then(({ default: LenisClass }) => {
        if (current !== generation || detach || !query.matches) return;
        detach = attach(new LenisClass(LENIS_OPTIONS));
      })
      // Without the chunk the page simply scrolls natively.
      .catch(report);
  };

  const sync = (): void => {
    if (query.matches) start();
    else stop();
  };
  query.addEventListener('change', sync);
  sync();
}
