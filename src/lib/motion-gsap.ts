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

import { TRANSITION_ATTRIBUTE } from '@/fx/transitions/controller';

import {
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
  parseReveal,
  startsBelowFold,
  type RevealKind,
} from './motion';
import { onSmoothScroll } from './smooth-scroll-controller';

gsap.registerPlugin(ScrollTrigger, SplitText);
// The mobile address bar showing and hiding changes the viewport height on every scroll; a
// refresh then would make reveals jump. Width changes still refresh.
ScrollTrigger.config({ ignoreMobileResize: true });

const EASE = 'power3.out';

function revealTween(
  element: HTMLElement,
  targets: gsap.TweenTarget,
  vars: gsap.TweenVars,
  onDone: () => void,
): gsap.core.Tween {
  return gsap.from(targets, {
    opacity: 0,
    duration: REVEAL_DURATION_S,
    ease: EASE,
    clearProps: 'opacity,transform',
    ...vars,
    scrollTrigger: { trigger: element, start: REVEAL_START, once: true },
    onComplete: onDone,
  });
}

function reveal(element: HTMLElement, kind: RevealKind, finished: Set<gsap.core.Tween>): void {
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
    return;
  }

  const targets = kind === 'stagger' ? Array.from(element.children) : element;
  const stagger = kind === 'stagger' ? { amount: REVEAL_STAGGER_S } : undefined;
  finished.add(revealTween(element, targets, { y: REVEAL_DISTANCE_PX, stagger }, markDone));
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
  const tweens = new Set<gsap.core.Tween>();
  const mm = gsap.matchMedia();

  mm.add(MOTION_ALLOWED_QUERY, () => {
    const viewport = window.innerHeight;
    const marked: HTMLElement[] = [];

    for (const element of document.querySelectorAll<HTMLElement>(`[${REVEAL_ATTRIBUTE}]`)) {
      const kind = parseReveal(element.getAttribute(REVEAL_ATTRIBUTE));
      if (!kind || !startsBelowFold(element.getBoundingClientRect().top, viewport)) continue;
      reveal(element, kind, tweens);
      marked.push(element);
    }
    for (const element of document.querySelectorAll<HTMLElement>(`[${SCROLL_OUT_ATTRIBUTE}]`)) {
      scrollOut(element);
    }

    return () => {
      tweens.clear();
      for (const element of marked) element.removeAttribute(REVEAL_STATE_ATTRIBUTE);
    };
  });

  // Print shows the whole page: finish every reveal that has not run yet.
  const finishAll = (): void => {
    for (const tween of tweens) {
      tween.scrollTrigger?.kill();
      tween.progress(1);
    }
  };
  window.addEventListener('beforeprint', finishAll);

  // The particle page transition (P1.FX.14) scales <main> while the new page grows in; positions
  // measured during it are off by a few percent. Measure again once it ends.
  const root = document.documentElement;
  const transitions = new MutationObserver(() => {
    if (!root.hasAttribute(TRANSITION_ATTRIBUTE)) ScrollTrigger.refresh();
  });
  transitions.observe(root, { attributes: true, attributeFilter: [TRANSITION_ATTRIBUTE] });

  // With Lenis (P1.LAY.10) the page moves inside its animation frame; updating ScrollTrigger there
  // keeps scrubbed parallax in the same frame instead of one native scroll event later.
  const offSmoothScroll = onSmoothScroll(() => ScrollTrigger.update());

  return () => {
    offSmoothScroll();
    transitions.disconnect();
    window.removeEventListener('beforeprint', finishAll);
    mm.revert();
  };
}
