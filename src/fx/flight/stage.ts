// The stage of the flight from the hero to the projects (P1.FX.24, tech.md §7.3). While the full FX
// runs, the stage is up to one screen taller and its title is sticky; the scroll itself stays
// native. Without FX the page never has the extra height, because only this module switches it on.
//
// Changing the height moves everything below the stage, so it happens only where nobody sees it:
// - below the first screen: at once, in both directions;
// - scrolled past, switching off: once the scroll rests, with the scroll position moved by the same
//   amount, so the page stands still;
// - on screen: later, when one of the two applies.
// It listens to the page itself instead of the render loop, because it also has to clean up after
// the loop has stopped (context lost for good, adaptive quality down to `static`).

import { FLIGHT_ATTRIBUTE, FLIGHT_ON } from './anchor';

const STAGE_SELECTOR = `[${FLIGHT_ATTRIBUTE}]`;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
/** The scroll rests once no scroll event came for this long. */
export const SCROLL_REST_MS = 200;

export interface StageBox {
  top: number;
  bottom: number;
}

export type StageChange = 'now' | 'compensated' | 'later';

/** When the stage may change its height, given where it is on screen. */
export function stageChange(box: StageBox, viewportHeight: number, on: boolean): StageChange {
  if (box.top >= viewportHeight) return 'now';
  // Switching on above the viewport would only add scroll nobody asked for.
  return !on && box.bottom <= 0 ? 'compensated' : 'later';
}

export interface FlightStage {
  /** True while the FX can draw the flight (running, on a tier that has it). */
  setLive: (live: boolean) => void;
  /** The stage's box on screen, or null while there is no flight on this page. */
  box: () => StageBox | null;
  /** Removes the extra height (as soon as nobody sees it) and then every listener. */
  dispose: () => void;
}

export function createFlightStage(): FlightStage {
  const root = document.documentElement;
  const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY);
  const abort = new AbortController();
  const { signal } = abort;
  let stage = document.querySelector(STAGE_SELECTOR);
  let live = false;
  let disposed = false;
  let rest = 0;

  const wanted = (): boolean => live && !reducedMotion.matches;
  const isOn = (): boolean => stage?.getAttribute(FLIGHT_ATTRIBUTE) === FLIGHT_ON;
  const apply = (element: Element, on: boolean): void =>
    element.setAttribute(FLIGHT_ATTRIBUTE, on ? FLIGHT_ON : '');

  const removeAbove = (element: Element): void => {
    // The browser's own scroll anchoring would correct the position a second time.
    root.style.overflowAnchor = 'none';
    const before = element.getBoundingClientRect().height;
    apply(element, false);
    const after = element.getBoundingClientRect().height;
    window.scrollBy({ top: after - before, behavior: 'instant' });
    requestAnimationFrame(() => root.style.removeProperty('overflow-anchor'));
  };

  const settle = (resting = false): void => {
    window.clearTimeout(rest);
    const on = wanted();
    if (stage && isOn() !== on) {
      const change = stageChange(stage.getBoundingClientRect(), window.innerHeight, on);
      if (change === 'now') apply(stage, on);
      else if (change === 'compensated') {
        if (resting) removeAbove(stage);
        else rest = window.setTimeout(() => settle(true), SCROLL_REST_MS);
      }
    }
    if (disposed && !isOn()) abort.abort();
  };

  const options = { signal, passive: true };
  window.addEventListener('scroll', () => settle(), options);
  window.addEventListener('resize', () => settle(), options);
  reducedMotion.addEventListener('change', () => settle(), { signal });
  // The router restores the scroll position while it swaps the page, so on the way back to Home the
  // stage must already have its height by then.
  document.addEventListener(
    'astro:before-swap',
    (event) => {
      const next = (event as Event & { newDocument?: Document }).newDocument;
      const element = next?.querySelector(STAGE_SELECTOR);
      if (element) apply(element, wanted());
    },
    { signal },
  );
  document.addEventListener(
    'astro:after-swap',
    () => {
      stage = document.querySelector(STAGE_SELECTOR);
      settle();
    },
    { signal },
  );

  return {
    setLive(next) {
      if (disposed || next === live) return;
      live = next;
      settle();
    },
    box: () => (stage && isOn() ? stage.getBoundingClientRect() : null),
    dispose() {
      if (disposed) return;
      disposed = true;
      live = false;
      settle();
    },
  };
}
