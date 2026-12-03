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

/** Set once the poster has finished fading out; text plates (src/styles/fx-shield.css) key off it. */
export const FX_POSTER_FADED_ATTRIBUTE = 'data-fx-poster-faded';

/**
 * Upper bound for the fade (`--dur-base`, 400 ms) if `transitionend` never comes: no transition
 * (display: none in print or forced colors), or the tab is in the background.
 */
export const FX_POSTER_FADE_FALLBACK_MS = 1000;

const pendingFade = new WeakMap<HTMLElement, () => void>();

/**
 * Cross-fades the poster out (`false`, the live canvas drew its first frame) or back in (`true`,
 * context lost or FX stopped). The fade and the `visibility` switch are CSS (FxPoster.astro), so
 * this only flips the state. Once the fade has finished it marks the poster as faded, which lifts
 * the text plates: until then the poster shows through the canvas behind text. Showing the poster
 * clears the mark at once. Returns whether a poster was found.
 */
export function setFxPosterVisible(visible: boolean, root: ParentNode = document): boolean {
  const poster = getFxPoster(root);
  if (!poster) return false;
  pendingFade.get(poster)?.();
  const state: FxPosterState = visible ? 'visible' : 'hidden';
  poster.dataset.state = state;
  if (visible) {
    poster.removeAttribute(FX_POSTER_FADED_ATTRIBUTE);
    return true;
  }

  let timer = 0;
  const onEnd = (event: TransitionEvent): void => {
    if (event.target === poster && event.propertyName === 'opacity') finish();
  };
  const cancel = (): void => {
    clearTimeout(timer);
    poster.removeEventListener('transitionend', onEnd);
    pendingFade.delete(poster);
  };
  const finish = (): void => {
    cancel();
    if (poster.dataset.state === 'hidden') poster.setAttribute(FX_POSTER_FADED_ATTRIBUTE, '');
  };
  timer = window.setTimeout(finish, FX_POSTER_FADE_FALLBACK_MS);
  poster.addEventListener('transitionend', onEnd);
  pendingFade.set(poster, cancel);
  return true;
}
