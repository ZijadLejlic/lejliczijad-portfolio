// The FLIP rearrangement of the Work grid (P1.WORK.02, tech.md §8). A lazy chunk: imported only
// when a filter changes and the visitor has not asked for reduced motion. GSAP itself is already
// loaded on /work by the scroll reveal (motion-gsap.ts), so this adds only the Flip plugin.

import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { WORK_FLIP_DURATION_S } from './work-filter';

gsap.registerPlugin(Flip, ScrollTrigger);

const LEAVE_SCALE = 0.94;
let active: gsap.core.Timeline | null = null;

/** Finishes a rearrangement that is still running (a second click mid-animation, a swap). */
export function finishFlip(): void {
  active?.progress(1);
  active = null;
}

/**
 * Records where every card is, lets `change` show and hide cards, then animates each card from
 * its old place to its new one; leaving cards fade out and arriving ones fade in.
 */
export function flipCards(items: readonly HTMLElement[], change: () => void): void {
  finishFlip();
  // A scroll reveal still waiting below the fold would keep cards at opacity 0: finish it first.
  for (const tween of gsap.getTweensOf(items)) {
    tween.scrollTrigger?.kill();
    tween.progress(1);
  }

  const state = Flip.getState(items);
  change();
  active = Flip.from(state, {
    targets: items,
    duration: WORK_FLIP_DURATION_S,
    ease: 'power2.inOut',
    absolute: true,
    onEnter: (entering) =>
      gsap.fromTo(
        entering,
        { opacity: 0, scale: LEAVE_SCALE },
        { opacity: 1, scale: 1, duration: WORK_FLIP_DURATION_S, ease: 'power2.out' },
      ),
    onLeave: (leaving) =>
      gsap.to(leaving, {
        opacity: 0,
        scale: LEAVE_SCALE,
        duration: WORK_FLIP_DURATION_S,
        ease: 'power2.in',
      }),
    onComplete: () => {
      active = null;
      gsap.set(items, { clearProps: 'opacity,scale,transform' });
      // The page got shorter or longer: triggers further down (footer reveal) measure again.
      ScrollTrigger.refresh();
    },
  });
}
