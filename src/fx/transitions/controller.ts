// The particle page transition (P1.FX.14, prd.md §6.4, tech.md §7.1 step 6). On a client-side
// navigation the particles fade out where they are (`transition-out`, src/fx/vortex/orbit.ts) while
// the old page shrinks and fades; the new page is swapped in without the browser's View Transition
// (which would freeze the canvas inside a snapshot), then the particles of the new page fade in
// (`transition-in`) while it grows back. Afterwards the FX settles into the page's own state
// (`data-fx-state` on <main>, `idle` by default).
//
// Timing: out 300 ms + in 350 ms = 650 ms (TRANSITION_TWEENS, within the 700 ms of prd.md §6.4).
// The new page is fetched while the out half runs; navigation waits for the out half at most
// OUT_WAIT_MAX_MS, and never at all once the page has loaded and the out half is done.
//
// Runs only while the live vortex can carry it (high and medium tiers, no reduced motion); in every
// other case the CSS cross-fade from src/styles/page-transition.css runs (P1.FX.15). This module has
// no WebGL: it talks to the FX state controller and to a content animator, so tests drive it with
// fake events.

import type { FxState, SetStateOptions, TransitionResult } from '../core/state';
import { EASINGS, TRANSITION_TWEENS, parseFxState } from '../core/state';

/** The longest navigation ever waits on the out animation (prd.md P1.FX.14). */
export const OUT_WAIT_MAX_MS = 350;

/** Out and in durations of the page content, the same as the particle tweens so both end together. */
export const CONTENT_OUT_MS = TRANSITION_TWEENS['transition-out'].duration * 1000;
export const CONTENT_IN_MS = TRANSITION_TWEENS['transition-in'].duration * 1000;

/** An exit can outlast its tween on a slow connection. Keep the page in view until the swap. */
export const CONTENT_SWAP_OPACITY = 0.6;

/** How far the old page shrinks towards the middle of the screen, and how big the new one starts. */
export const CONTENT_OUT_SCALE = 0.94;
export const CONTENT_IN_SCALE = 1.03;

/** The page state when <main> names none. */
export const DEFAULT_PAGE_STATE: FxState = 'idle';

/** Set on <html> from the first frame of `transition-out` until the new page has grown back in. */
export const TRANSITION_ATTRIBUTE = 'data-fx-transition';
export type TransitionPhase = 'out' | 'in';

const BEFORE_PREPARATION = 'astro:before-preparation';
const BEFORE_SWAP = 'astro:before-swap';
const AFTER_SWAP = 'astro:after-swap';

/** The parts of Astro's `astro:before-preparation` event this module uses. */
export interface PreparationEvent extends Event {
  signal?: AbortSignal;
  loader: () => Promise<void>;
}

/** The parts of Astro's `astro:before-swap` event this module uses. */
export interface SwapEvent extends Event {
  viewTransition?: { ready: Promise<unknown>; skipTransition: () => void };
}

export interface ContentAnimator {
  /** Shrinks and fades the current page. Starts from wherever an earlier call left it. */
  leave: () => void;
  /** Grows the freshly swapped page back in, then leaves it with no inline effect. */
  enter: () => void;
  cancel: () => void;
}

export interface PageTransitionDeps {
  /** Where Astro dispatches its navigation events: `document`. */
  target: EventTarget;
  setState: (state: FxState, options?: SetStateOptions) => Promise<TransitionResult>;
  /** Checked at the start of each navigation: live tier and no reduced motion. */
  enabled: () => boolean;
  /** The state of the page now shown (read from <main> after the swap). */
  pageState: () => FxState;
  content: ContentAnimator;
  setPhase: (phase: TransitionPhase | null) => void;
  wait: (ms: number) => Promise<void>;
}

export interface PageTransitions {
  /** True from `astro:before-preparation` until the new page's state tween has been started. */
  readonly active: boolean;
  dispose: () => void;
}

/** Reads the page state from `data-fx-state` on <main>; anything unknown gives the default. */
export function readPageState(main: Element | null): FxState {
  return parseFxState(main?.getAttribute('data-fx-state')) ?? DEFAULT_PAGE_STATE;
}

/**
 * Wraps Astro's page loader so navigation also waits for the out animation, but never longer than
 * OUT_WAIT_MAX_MS. Both run in parallel: a slow fetch never adds to the wait.
 */
export function withOutWait(
  loader: () => Promise<void>,
  out: Promise<unknown>,
  wait: (ms: number) => Promise<void>,
): () => Promise<void> {
  return async () => {
    await Promise.all([loader(), Promise.race([out, wait(OUT_WAIT_MAX_MS)])]);
  };
}

export function attachPageTransitions(deps: PageTransitionDeps): PageTransitions {
  let active = false;
  let entering = false;
  let disposed = false;
  // A newer navigation or the page state tween makes an older chain's `then` stale.
  let generation = 0;

  let unwatch: (() => void) | undefined;

  const restore = (): void => {
    if (!active && !entering) return;
    unwatch?.();
    unwatch = undefined;
    generation += 1;
    active = entering = false;
    deps.content.cancel();
    deps.setPhase(null);
    void deps.setState(deps.pageState(), { immediate: true });
  };

  const onPreparation = (event: Event): void => {
    const prep = event as PreparationEvent;
    if (!deps.enabled() || prep.defaultPrevented || prep.signal?.aborted) {
      restore();
      return;
    }
    unwatch?.();
    entering = false;
    active = true;
    const mine = ++generation;
    deps.setPhase('out');
    deps.content.leave();
    const out = deps.setState('transition-out');

    // Astro never dispatches a swap for a cancelled preparation. Only this navigation
    // can undo its exit, even if a previous loader rejects after a second click.
    const recover = (): void => {
      if (!disposed && mine === generation) restore();
    };
    // The router aborts this navigation right before it announces the next one, in the same task.
    // Waiting a microtask lets that one take over from the current look instead of a full page.
    const onAbort = (): void => queueMicrotask(recover);
    prep.signal?.addEventListener('abort', onAbort, { once: true });
    unwatch = () => prep.signal?.removeEventListener('abort', onAbort);
    queueMicrotask(() => {
      if (prep.defaultPrevented) recover();
    });
    const load = withOutWait(prep.loader, out, deps.wait);
    prep.loader = async () => {
      try {
        await load();
        if (prep.defaultPrevented || !deps.enabled()) recover();
      } catch (error) {
        recover();
        throw error;
      }
    };
  };

  const onBeforeSwap = (event: Event): void => {
    if (!active) return;
    if (!deps.enabled()) {
      restore();
      return;
    }
    // The browser's View Transition would show a frozen snapshot of the canvas; the particles and the
    // content animator carry the transition instead. Skipping rejects `ready` with an AbortError,
    // which is expected, so it is silenced first (as Astro does).
    const transition = (event as SwapEvent).viewTransition;
    if (!transition) return;
    transition.ready.catch(() => undefined);
    transition.skipTransition();
  };

  const onAfterSwap = (): void => {
    if (!active) return;
    unwatch?.();
    unwatch = undefined;
    active = false;
    const mine = (generation += 1);
    entering = true;
    deps.setPhase('in');
    deps.content.enter();
    void deps.setState('transition-in').then((result) => {
      if (disposed || mine !== generation) return;
      entering = false;
      deps.content.cancel();
      deps.setPhase(null);
      if (result === 'completed') void deps.setState(deps.pageState());
    });
  };

  deps.target.addEventListener(BEFORE_PREPARATION, onPreparation);
  deps.target.addEventListener(BEFORE_SWAP, onBeforeSwap);
  deps.target.addEventListener(AFTER_SWAP, onAfterSwap);

  // The page the FX starts on: its state applies at once, there is nothing to transition from.
  void deps.setState(deps.pageState(), { immediate: true });

  return {
    get active() {
      return active;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unwatch?.();
      unwatch = undefined;
      deps.content.cancel();
      active = false;
      deps.setPhase(null);
      deps.target.removeEventListener(BEFORE_PREPARATION, onPreparation);
      deps.target.removeEventListener(BEFORE_SWAP, onBeforeSwap);
      deps.target.removeEventListener(AFTER_SWAP, onAfterSwap);
    },
  };
}

const cssEase = (name: keyof typeof EASINGS): string => `cubic-bezier(${EASINGS[name].join(', ')})`;

/** <main> and the site footer: the header stays put, so the page keeps its frame. */
function contentElements(doc: Document): HTMLElement[] {
  return [doc.getElementById('main-content'), doc.querySelector('.site-footer')].filter(
    (element): element is HTMLElement => element instanceof HTMLElement,
  );
}

/** The viewport centre in the element's own box, so the page scales around it. */
function viewportOrigin(element: HTMLElement, view: Window): string {
  const box = element.getBoundingClientRect();
  const x = view.innerWidth / 2 - box.left;
  const y = view.innerHeight / 2 - box.top;
  return `${x.toFixed(1)}px ${y.toFixed(1)}px`;
}

/**
 * Animates the page content with the Web Animations API, transform and opacity only (AGENTS.md
 * §6.3). The out animation fills forwards (the old page is removed by the swap anyway); the in
 * animation leaves nothing behind, so <main> never keeps a transform that would trap fixed
 * descendants.
 */
export function createContentAnimator(doc: Document = document): ContentAnimator {
  const view = doc.defaultView ?? window;
  const running = new Map<HTMLElement, Animation>();
  const cancel = (): void => {
    for (const animation of running.values()) animation.cancel();
    running.clear();
  };

  return {
    leave() {
      for (const element of contentElements(doc)) {
        // Read the current look (an interrupted out animation included) before replacing it.
        const style = view.getComputedStyle(element);
        const from = { opacity: style.opacity, transform: style.transform };
        running.get(element)?.cancel();
        const origin = viewportOrigin(element, view);
        running.set(
          element,
          element.animate(
            [
              { ...from, transformOrigin: origin },
              {
                opacity: CONTENT_SWAP_OPACITY,
                transform: `scale(${CONTENT_OUT_SCALE})`,
                transformOrigin: origin,
              },
            ],
            { duration: CONTENT_OUT_MS, easing: cssEase('in-out'), fill: 'forwards' },
          ),
        );
      }
    },
    cancel,
    enter() {
      cancel();
      for (const element of contentElements(doc)) {
        const origin = viewportOrigin(element, view);
        running.set(
          element,
          element.animate(
            [
              {
                opacity: CONTENT_SWAP_OPACITY,
                transform: `scale(${CONTENT_IN_SCALE})`,
                transformOrigin: origin,
              },
              { opacity: 1, transform: 'none', transformOrigin: origin },
            ],
            { duration: CONTENT_IN_MS, easing: cssEase('out') },
          ),
        );
      }
    },
  };
}

/** The real browser wiring used by initFx. */
export function browserPageTransitions(options: {
  setState: PageTransitionDeps['setState'];
  live: () => boolean;
}): PageTransitions {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  return attachPageTransitions({
    target: document,
    setState: options.setState,
    enabled: () => options.live() && !reducedMotion.matches,
    pageState: () => readPageState(document.getElementById('main-content')),
    content: createContentAnimator(document),
    setPhase: (phase) => {
      if (phase) root.setAttribute(TRANSITION_ATTRIBUTE, phase);
      else root.removeAttribute(TRANSITION_ATTRIBUTE);
    },
    wait: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
  });
}
