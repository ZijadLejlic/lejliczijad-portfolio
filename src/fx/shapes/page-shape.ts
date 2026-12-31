// How much of a page's shape is loose dust (P5.UP.15, tech.md §7.7). Pure, without three.js or the
// DOM: orbit.ts reads the anchor and the scroll position, this module turns them into one number
// for the shader (scatterGrain in page-shapes.glsl). The particles settle into the shape when the
// page opens and come loose again with the first scroll, along the same path in both directions.

export const PAGE_SHAPE = {
  /** Seconds until the last particle is in its place after the page opens. */
  FORM_S: 1.6,
  /** All dust once this share of the way from the top of the page to the shape's end is scrolled. */
  SCATTER_END: 0.8,
  /** How fast the dust follows the scroll (1/s); a wheel notch then takes ~0.3 s. */
  FOLLOW: 9,
  /** Below this distance from the target the value lands on it, so a gone shape is not drawn. */
  SNAP: 0.002,
} as const;

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/** 0 at the top of the page, 1 once the shape is gone. `bottom` is its lower edge on the page (px). */
export function shapeScatter(scrollY: number, bottom: number): number {
  if (!(bottom > 0)) return 0;
  return clamp01(scrollY / (bottom * PAGE_SHAPE.SCATTER_END));
}

export interface PageShapeMotion {
  /** 0 = the finished shape, 1 = all of it is gone. */
  readonly scatter: number;
  /** Advances by `delta` seconds towards the scroll target (`shapeScatter()`). */
  step: (target: number, delta: number) => number;
  /** A new page: the shape forms again. */
  reset: () => void;
}

export function createPageShapeMotion(): PageShapeMotion {
  let formed = 0;
  // Null until the first frame: a page opened halfway down starts there, without a flash.
  let scrolled: number | null = null;

  return {
    get scatter() {
      return Math.max(1 - formed, scrolled ?? 0);
    },
    step(target, delta) {
      formed = Math.min(formed + Math.max(delta, 0) / PAGE_SHAPE.FORM_S, 1);
      const from: number = scrolled ?? target;
      const next = from + (target - from) * (1 - Math.exp(-PAGE_SHAPE.FOLLOW * Math.max(delta, 0)));
      scrolled = Math.abs(target - next) < PAGE_SHAPE.SNAP ? target : next;
      return this.scatter;
    },
    reset() {
      formed = 0;
      scrolled = null;
    },
  };
}
