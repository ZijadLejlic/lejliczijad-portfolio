// FX poster contract (P1.FX.03). BaseLayout renders FxPoster once per page, right under the FX
// canvas. FX code (initFx, P1.FX.04) hides it once the live vortex draws and shows it again when
// the context is lost, and never creates its own poster (tech.md §7.1, §7.6). The persist name
// lives in src/lib/view-transitions.ts, so the state survives navigation.
export const FX_POSTER_ATTRIBUTE = 'data-fx-poster';
export const FX_POSTER_SELECTOR = `[${FX_POSTER_ATTRIBUTE}]`;

export type FxPosterState = 'visible' | 'hidden';

/** The site's FX poster in the current document, or null (a page outside BaseLayout). */
export function getFxPoster(root: ParentNode = document): HTMLElement | null {
  const el = root.querySelector(FX_POSTER_SELECTOR);
  return el instanceof HTMLElement ? el : null;
}

/**
 * Cross-fades the poster out (`false`, the live canvas drew its first frame) or back in (`true`,
 * context lost or FX stopped). The fade and the `visibility` switch are CSS (FxPoster.astro), so
 * this only flips the state. Returns whether a poster was found.
 */
export function setFxPosterVisible(visible: boolean, root: ParentNode = document): boolean {
  const poster = getFxPoster(root);
  if (!poster) return false;
  const state: FxPosterState = visible ? 'visible' : 'hidden';
  poster.dataset.state = state;
  return true;
}
