// View Transitions contract (P1.LAY.07). BaseLayout renders Astro's <ClientRouter />, so same-origin
// links swap the page without a full reload, and an element marked with the same
// `transition:persist` name on the old and the new page is moved over as the same DOM node.
//
// The FX canvas (FxCanvas, P1.FX.02) is that element: its WebGL context, renderer and render loop
// survive navigation, and initRenderer()/initLoop() return the existing instances for it
// (tech.md §7.1, §7.6). Every page renders the canvas through BaseLayout under this one name; a
// second name or a page without the canvas would drop it and force a new context.
export const FX_CANVAS_PERSIST = 'fx-canvas';

/**
 * The static poster under the canvas (FxPoster, P1.FX.03) persists too, so its visible or hidden
 * state survives navigation: after the live canvas hides it, a page swap must not bring it back.
 */
export const FX_POSTER_PERSIST = 'fx-poster';

/**
 * Prefetch strategies Astro understands on `data-astro-prefetch` (astro.config.ts keeps
 * `prefetchAll: false`, so only links that opt in prefetch). `hover` also covers keyboard focus
 * and touchstart; `viewport` is for the few links a visitor is very likely to follow next.
 * Astro skips prefetching on Save-Data and 2G connections.
 */
export type PrefetchStrategy = 'hover' | 'tap' | 'viewport' | 'load';
