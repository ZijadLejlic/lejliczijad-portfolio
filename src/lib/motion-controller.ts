// Starts the scroll animations on each page (P1.HOME.11, tech.md §8). This module is in the
// initial bundle and stays tiny: GSAP (motion-gsap.ts) is imported only when a page has something
// to animate and the visitor has not asked for reduced motion. Cleanup runs before every swap
// (onPage), so ScrollTriggers never outlive their page.

import { onPage } from './lifecycle';
import { MOTION_ALLOWED_QUERY, REVEAL_ATTRIBUTE, SCROLL_OUT_ATTRIBUTE } from './motion';

let installed = false;

function report(error: unknown): void {
  if (typeof reportError === 'function') reportError(error);
  else console.error(error);
}

/** Registers the page lifecycle once per visit; later calls do nothing. */
export function installScrollMotion(): void {
  if (installed) return;
  installed = true;

  onPage(() => {
    if (!document.querySelector(`[${REVEAL_ATTRIBUTE}], [${SCROLL_OUT_ATTRIBUTE}]`)) {
      return undefined;
    }

    let stop: (() => void) | null = null;
    let disposed = false;

    // After the first opt-in GSAP's own matchMedia handles subsequent changes.
    const motion = window.matchMedia(MOTION_ALLOWED_QUERY);
    const load = (): void => {
      import('./motion-gsap')
        .then(({ startScrollMotion }) => {
          // The page may already be gone (a fast navigation) by the time the chunk arrives.
          if (!disposed) stop = startScrollMotion();
        })
        // A failed chunk only means no animation: nothing was hidden yet, so the page is complete.
        .catch(report);
    };
    if (motion.matches) load();
    else motion.addEventListener('change', load, { once: true });

    return () => {
      motion.removeEventListener('change', load);
      disposed = true;
      stop?.();
      stop = null;
    };
  });
}
