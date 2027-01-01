// The GSAP side of the scroll animations (P1.HOME.11, tech.md §8). Loaded lazily by
// motion-controller.ts, so GSAP is never in the initial bundle and never downloaded with reduced
// motion. The attribute contract and timings are in motion.ts.
//
// Rules this file keeps:
// - Start states are set here (gsap.from with immediateRender), never in CSS: no JS, no hiding.
// - Only elements below the first screen are hidden (startsBelowFold), so LCP is never delayed.
// - Each reveal finishes within REVEAL_MAX_S and leaves no inline styles behind (clearProps), and a
//   split heading goes back to plain text.
// - Everything lives in one gsap.matchMedia() context: switching reduced motion on mid-visit, or
//   leaving the page, reverts every tween, ScrollTrigger and split in one call.

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

import { ease } from '@/fx/core/state';
import { FLIGHT_ATTRIBUTE, FLIGHT_ON, FLIGHT_TITLE_ATTRIBUTE } from '@/fx/flight/anchor';
import { TRANSITION_ATTRIBUTE } from '@/fx/transitions/controller';

import {
  FLIGHT_TITLE_SCALE,
  FLIGHT_WORD_BLUR_PX,
  FLIGHT_WORD_SCALE,
  MOTION_ALLOWED_QUERY,
  REVEAL_ATTRIBUTE,
  REVEAL_DISTANCE_PX,
  REVEAL_DURATION_S,
  REVEAL_STAGGER_S,
  REVEAL_START,
  REVEAL_STATE_ATTRIBUTE,
  REVEAL_WORD_DISTANCE_PERCENT,
  SCROLL_OUT_ATTRIBUTE,
  SCROLL_OUT_SHIFT,
  isScrollJump,
  parseReveal,
  startsBelowFold,
  type RevealKind,
} from './motion';
import { onSmoothScroll } from './smooth-scroll-controller';

gsap.registerPlugin(ScrollTrigger, SplitText);
// The mobile address bar showing and hiding changes the viewport height on every scroll; a
// refresh then would make reveals jump. Width changes still refresh.
ScrollTrigger.config({ ignoreMobileResize: true });

// Share the CSS token curves with the page transition.
const easeOut = (progress: number): number => ease('out', progress);
const easeInOut = (progress: number): number => ease('in-out', progress);

function revealTween(
  element: HTMLElement,
  targets: gsap.TweenTarget,
  vars: gsap.TweenVars,
  onDone: () => void,
): gsap.core.Tween {
  return gsap.from(targets, {
    opacity: 0,
    duration: REVEAL_DURATION_S,
    ease: easeOut,
    clearProps: 'opacity,transform',
    ...vars,
    scrollTrigger: {
      trigger: element,
      start: REVEAL_START,
      once: true,
      // A jump can land in the middle of the screen or continue beyond the element
      // on the next frame. Only finish a running reveal once it has left the viewport.
      onEnter: (trigger) => {
        if (isScrollJump(element.getBoundingClientRect().top, window.innerHeight)) {
          trigger.animation?.progress(1);
        }
      },
      onLeave: (trigger) => {
        if (element.getBoundingClientRect().bottom <= 0) trigger.animation?.progress(1);
      },
    },
    onComplete: onDone,
  });
}

type Motion = gsap.core.Tween | gsap.core.Timeline;

/** Hides the element until it scrolls into view. Returns the undo for a reveal that has not run. */
function reveal(element: HTMLElement, kind: RevealKind, finished: Set<Motion>): () => void {
  element.setAttribute(REVEAL_STATE_ATTRIBUTE, 'pending');
  const markDone = (): void => element.setAttribute(REVEAL_STATE_ATTRIBUTE, 'done');

  if (kind === 'words') {
    const orbit = element.closest('section')?.querySelector('[data-orbit]');
    const split = SplitText.create(element, {
      type: 'words',
      aria: 'auto',
      ...(orbit && { mask: 'words' }),
    });
    const tween = revealTween(
      element,
      split.words,
      {
        yPercent: orbit ? 100 : REVEAL_WORD_DISTANCE_PERCENT,
        stagger: { amount: REVEAL_STAGGER_S },
      },
      () => {
        // Back to the original markup: no aria-label stand-in, nothing left for the shields or
        // a later resize to deal with.
        split.revert();
        markDone();
      },
    );
    finished.add(tween);
    return () => {
      finished.delete(tween);
      tween.revert();
      split.revert();
    };
  }

  const targets = kind === 'stagger' ? Array.from(element.children) : element;
  const stagger = kind === 'stagger' ? { amount: REVEAL_STAGGER_S } : undefined;
  const tween = revealTween(element, targets, { y: REVEAL_DISTANCE_PX, stagger }, markDone);
  finished.add(tween);
  return () => {
    finished.delete(tween);
    tween.revert();
  };
}

/**
 * The title of the flight (P1.FX.24): its words come out of the depth of the vortex one by one, then
 * the title moves from the middle of the tunnel to its place. The words run once and on time, like
 * every reveal, and only the title as a whole follows the scroll: wherever the visitor stops, it is
 * one readable line and never words of different sizes (P5.UP.02).
 */
function flyTitle(stage: HTMLElement, title: HTMLElement, running: Set<Motion>): void {
  const heading = title.querySelector<HTMLElement>(`[${REVEAL_ATTRIBUTE}]`);
  if (!heading) return;
  const markDone = (): void => heading.setAttribute(REVEAL_STATE_ATTRIBUTE, 'done');

  if (startsBelowFold(heading.getBoundingClientRect().top, window.innerHeight)) {
    heading.setAttribute(REVEAL_STATE_ATTRIBUTE, 'pending');
    const split = SplitText.create(heading, { type: 'words', aria: 'auto' });
    running.add(
      revealTween(
        heading,
        split.words,
        {
          scale: FLIGHT_WORD_SCALE,
          filter: `blur(${FLIGHT_WORD_BLUR_PX}px)`,
          stagger: { amount: REVEAL_STAGGER_S },
          clearProps: 'opacity,filter,transform',
        },
        () => {
          split.revert();
          markDone();
        },
      ),
    );
  } else markDone();

  // offsetWidth ignores the transforms set below.
  const scale = (): number =>
    Math.max(1, Math.min(FLIGHT_TITLE_SCALE, stage.clientWidth / title.offsetWidth));
  const centered = (): number => (stage.clientWidth - title.offsetWidth * scale()) / 2;
  const rest = (): number =>
    (Number.parseFloat(getComputedStyle(title).insetBlockStart) || 0) + title.offsetHeight;
  // Times are shares of the flight: the title waits in the middle, then takes its place.
  const flight = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: stage,
      start: 'top 88%',
      // Where the title stops being sticky and scrolls on with the page.
      end: () => `bottom ${rest()}px`,
      scrub: true,
      invalidateOnRefresh: true,
    },
  });
  flight
    .fromTo(
      title,
      { x: centered, scale, transformOrigin: '0% 50%' },
      { x: 0, scale: 1, duration: 0.35, ease: easeInOut, immediateRender: true },
      0.55,
    )
    .set({}, {}, 1);
  running.add(flight);
}

/** Runs flyTitle() while the stage is switched on (src/fx/flight/stage.ts). Returns the cleanup. */
function followFlight(
  stage: HTMLElement,
  running: Set<Motion>,
  pending: ReadonlyMap<HTMLElement, () => void>,
): () => void {
  const title = stage.querySelector<HTMLElement>(`[${FLIGHT_TITLE_ATTRIBUTE}]`);
  let context: gsap.Context | null = null;

  const sync = (): void => {
    const on = stage.getAttribute(FLIGHT_ATTRIBUTE) === FLIGHT_ON;
    if (!title || on === Boolean(context)) return;
    if (on) {
      // The flight replaces the plain reveal the title got before the FX was running.
      for (const [element, undo] of pending) {
        const waits = element.getAttribute(REVEAL_STATE_ATTRIBUTE) === 'pending';
        if (waits && title.contains(element)) undo();
      }
      context = gsap.context(() => {
        // The stage can switch off and on within a visit. Print must only finish live tweens.
        const flight = new Set<Motion>();
        flyTitle(stage, title, flight);
        for (const animation of flight) running.add(animation);
        return () => {
          for (const animation of flight) running.delete(animation);
          title.querySelector(`[${REVEAL_ATTRIBUTE}]`)?.removeAttribute(REVEAL_STATE_ATTRIBUTE);
        };
      });
    } else {
      context?.revert();
      context = null;
    }
    // Everything below the stage has moved.
    ScrollTrigger.refresh();
  };
  const switches = new MutationObserver(sync);
  switches.observe(stage, { attributes: true, attributeFilter: [FLIGHT_ATTRIBUTE] });
  sync();

  return () => {
    switches.disconnect();
    context?.revert();
  };
}

function scrollOut(element: HTMLElement): void {
  const section = element.closest('section') ?? element;
  gsap.to(element, {
    y: () => -SCROLL_OUT_SHIFT * window.innerHeight,
    ease: 'none',
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      invalidateOnRefresh: true,
    },
  });
}

/** Sets up every reveal and parallax on the current page. Returns the cleanup. */
export function startScrollMotion(): () => void {
  const tweens = new Set<Motion>();
  const mm = gsap.matchMedia();

  mm.add(MOTION_ALLOWED_QUERY, () => {
    const viewport = window.innerHeight;
    const marked = new Map<HTMLElement, () => void>();

    for (const element of document.querySelectorAll<HTMLElement>(`[${REVEAL_ATTRIBUTE}]`)) {
      const kind = parseReveal(element.getAttribute(REVEAL_ATTRIBUTE));
      if (!kind || !startsBelowFold(element.getBoundingClientRect().top, viewport)) continue;
      marked.set(element, reveal(element, kind, tweens));
    }
    // A finger scrolls the page ahead of our frames, so copy that is moved by hand would shake.
    if (window.matchMedia('(pointer: fine)').matches) {
      for (const element of document.querySelectorAll<HTMLElement>(`[${SCROLL_OUT_ATTRIBUTE}]`)) {
        scrollOut(element);
      }
    }
    const stage = document.querySelector<HTMLElement>(`[${FLIGHT_ATTRIBUTE}]`);
    const stopFlight = stage ? followFlight(stage, tweens, marked) : null;

    const complete = (tween: Motion): void => {
      tween.scrollTrigger?.kill(false, true);
      tween.progress(1);
    };
    // An anchor may contain a reveal (Home project) or sit inside a staggered grid.
    // Finish just that reveal before focus or hover becomes visible, even without a scroll.
    const finish = (shouldFinish: (element: Element, trigger: ScrollTrigger) => boolean): void => {
      for (const tween of tweens) {
        const trigger = tween.scrollTrigger;
        const element = trigger?.trigger;
        if (!element || element.getAttribute(REVEAL_STATE_ATTRIBUTE) !== 'pending') continue;
        if (!shouldFinish(element, trigger)) continue;
        complete(tween);
      }
    };
    const interact = (event: FocusEvent | PointerEvent): void => {
      if (!(event.target instanceof Element)) return;
      const control = event.target.closest('a, button, input, select, textarea, summary');
      if (
        !control ||
        (event.relatedTarget instanceof Node && control.contains(event.relatedTarget))
      )
        return;
      finish((element) => element.contains(control) || control.contains(element));
    };
    // Keep the full reveal at 88% during a normal scroll. If the visitor stops short of
    // that line, the last visible strip must not sit blank until the next wheel event.
    const settle = (): void =>
      finish(
        (element, trigger) =>
          trigger.progress === 0 && element.getBoundingClientRect().top < window.innerHeight,
      );
    // Print shows the whole page, with the title of the flight in its place too.
    const print = (): void => tweens.forEach(complete);
    ScrollTrigger.addEventListener('scrollEnd', settle);
    document.addEventListener('focusin', interact);
    document.addEventListener('pointerover', interact);
    window.addEventListener('beforeprint', print);

    // Re-measure once the new page is no longer scaled by its entrance animation.
    const root = document.documentElement;
    const transitions = new MutationObserver(() => {
      if (!root.hasAttribute(TRANSITION_ATTRIBUTE)) ScrollTrigger.refresh();
    });
    transitions.observe(root, { attributeFilter: [TRANSITION_ATTRIBUTE] });
    const offSmoothScroll = onSmoothScroll(() => ScrollTrigger.update());

    return () => {
      offSmoothScroll();
      transitions.disconnect();
      ScrollTrigger.removeEventListener('scrollEnd', settle);
      document.removeEventListener('focusin', interact);
      document.removeEventListener('pointerover', interact);
      window.removeEventListener('beforeprint', print);
      stopFlight?.();
      tweens.clear();
      for (const element of marked.keys()) element.removeAttribute(REVEAL_STATE_ATTRIBUTE);
    };
  });

  return () => mm.revert();
}
