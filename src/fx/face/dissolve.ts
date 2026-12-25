// Scroll dissolve of the hero head (P1.FACE.09, tech.md §7.4). Pure, without three.js or the DOM:
// hero.ts measures how far the hero section has scrolled up, this module turns that into a smooth
// progress. The edge behind which the head is dust (stream.ts) moves from the ears over the face
// with it, so the portrait joins the stream back to front and the flight to the projects takes over.
//
// The target is a pure function of the scroll position, so the morph is reversible: scrolling back
// up brings the points home. Scroll positions arrive in steps (a wheel notch moves the page by
// ~100 px), so the progress follows the target with a frame-rate-independent exponential instead
// of jumping, and the points never twitch. At full dissolve the head is invisible and is not drawn.

/** Tuning of the dissolve. */
export const FACE_DISSOLVE = {
  /** Share of the hero's height scrolled when the head is fully gone (well before it leaves). */
  END: 0.6,
  /** How fast the progress follows the scroll target (1/s); ~0.3 s to cover a wheel notch. */
  FOLLOW: 10,
  /** Below this distance from the target the progress snaps to it. */
  SNAP: 0.001,
} as const;

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/**
 * How far the hero has scrolled away (0..1): 0 while its top is at or below the top of the
 * viewport, 1 once `end` of its height has scrolled past it. `top` is the hero's top in viewport
 * px (negative once scrolled), `height` its height in px.
 */
export function heroScrollProgress(
  top: number,
  height: number,
  end: number = FACE_DISSOLVE.END,
): number {
  if (height <= 0 || end <= 0) return 0;
  return clamp01(-top / (height * end));
}

export interface FaceDissolve {
  /** 0 = the head is whole, 1 = every point is in the stream. */
  readonly progress: number;
  /**
   * Moves the progress towards `target` (0..1) over `delta` seconds. `snap` jumps straight to it
   * (the head is off screen, or this is its first frame), so nothing animates where nobody sees it.
   */
  step: (target: number, delta: number, snap?: boolean) => number;
}

export function createFaceDissolve(follow: number = FACE_DISSOLVE.FOLLOW): FaceDissolve {
  let progress = 0;
  let started = false;

  return {
    get progress() {
      return progress;
    },
    step(target, delta, snap = false) {
      const goal = clamp01(target);
      if (snap || !started) {
        started = true;
        progress = goal;
        return progress;
      }
      const t = 1 - Math.exp(-follow * Math.max(delta, 0));
      progress += (goal - progress) * t;
      if (Math.abs(goal - progress) < FACE_DISSOLVE.SNAP) progress = goal;
      return progress;
    },
  };
}
