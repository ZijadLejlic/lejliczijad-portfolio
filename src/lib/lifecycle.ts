// Page lifecycle under the client router (P1.LAY.08, tech.md §8).
//
// With <ClientRouter /> a module script runs once per visit, not once per page, so code that
// touches page DOM must start on every `astro:page-load` and stop on `astro:before-swap`. Doing it
// by hand leaks: a listener added on each page-load and never removed is one more listener after
// every navigation. `onPage()` owns that pairing, so the cleanup cannot be forgotten.

/** Fired on the first load and after every client-side navigation. */
export const PAGE_LOAD_EVENT = 'astro:page-load';
/** Fired when the old page is about to be replaced; the last moment its DOM is still in place. */
export const BEFORE_SWAP_EVENT = 'astro:before-swap';

export type PageCleanup = () => void;
/** Starts per-page work. Return a function that undoes everything it started. */
export type PageInit = () => PageCleanup | undefined;

export interface OnPageOptions {
  /** Where the router announces lifecycle events; defaults to `document`. */
  target?: EventTarget;
  /** Receives errors thrown by `init` or a cleanup; defaults to `reportError`. */
  onError?: (error: unknown) => void;
}

/** Stops listening and runs the cleanup of the page that is currently active. */
export type OnPageDispose = () => void;

function defaultOnError(error: unknown): void {
  // `reportError` raises a window `error` event (so it is visible) without unwinding the
  // lifecycle event that called us, which would stop the other `onPage()` handlers.
  if (typeof reportError === 'function') reportError(error);
  else console.error(error);
}

/**
 * Runs `init` on every page load and its returned cleanup right before that page is swapped out.
 *
 * Call it once, synchronously, from a page script (module scripts are deduplicated by Astro, so
 * it registers once per visit). `init` runs for pages that do not contain your elements too, so
 * look them up inside `init` and return early when they are absent. Code loaded lazily after the
 * first `astro:page-load` has already fired must run its first `init` itself.
 *
 * Returns a dispose function for code that is not meant to live for the whole visit.
 */
export function onPage(init: PageInit, options: OnPageOptions = {}): OnPageDispose {
  const target = options.target ?? document;
  const onError = options.onError ?? defaultOnError;
  let cleanup: PageCleanup | null = null;

  const runCleanup = (): void => {
    const current = cleanup;
    cleanup = null;
    if (!current) return;
    try {
      current();
    } catch (error) {
      onError(error);
    }
  };

  const handleLoad = (): void => {
    // A page-load with no swap before it (a second load event on the same page) must not stack
    // a second set of listeners on top of the first.
    runCleanup();
    try {
      const result = init();
      cleanup = typeof result === 'function' ? result : null;
    } catch (error) {
      onError(error);
    }
  };

  target.addEventListener(PAGE_LOAD_EVENT, handleLoad);
  target.addEventListener(BEFORE_SWAP_EVENT, runCleanup);

  return () => {
    target.removeEventListener(PAGE_LOAD_EVENT, handleLoad);
    target.removeEventListener(BEFORE_SWAP_EVENT, runCleanup);
    runCleanup();
  };
}
