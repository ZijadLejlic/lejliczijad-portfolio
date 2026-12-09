// Hover scatter of the hero head (P1.FACE.08, tech.md §7.4). Pure, without three.js or the DOM:
// hero.ts feeds it the pointer (CSS px in the viewport) and the frame time, and hands the result to
// the face points shader, which pushes the points inside a screen-space radius around the field's
// centre away from it.
//
// The shader is stateless, so the spring lives here, on the field: its centre follows the pointer
// with a stiff spring (a short lag), and its amount is a softer, underdamped spring. A moving mouse
// raises the amount (the points scatter), a resting mouse lets it fall back to a small idle hole,
// and a mouse that leaves the window lets it fall to zero; on the way down the spring overshoots
// past zero, so the points gather a little towards the cursor before they settle (the "povratak
// oprugom" of prd.md). Touch never moves the field: the pointer input ignores it.

import { stepSpring, type SpringAxis } from './turn';

/** Tuning of the hover scatter. */
export const FACE_SCATTER = {
  /** Radius of the field as a share of the head's height on screen. */
  RADIUS: 0.16,
  /**
   * Largest push at the centre, as a share of the radius. At most half the radius (with the
   * amount's overshoot), so points never cross each other: the hole compresses into a ring.
   */
  PUSH: 0.42,
  /** Pull towards the camera at the centre (model units), so pushed points float over the face. */
  LIFT: 0.04,
  /** Amount while the mouse rests: a small, steady hole under the cursor. */
  IDLE_AMOUNT: 0.3,
  /** Pointer speed (viewport heights per second) that gives the full amount. */
  FULL_SPEED: 1.2,
  /** How fast the motion boost decays once the pointer slows down (1/s); it rises at once. */
  MOTION_DECAY: 2.5,
  /** Amount spring (unit mass): underdamped (ζ ≈ 0.5), so the return overshoots a little. */
  AMOUNT_STIFFNESS: 120,
  AMOUNT_DAMPING: 11,
  /** Centre spring: stiff and nearly critical, a short lag behind the cursor. */
  FOLLOW_STIFFNESS: 300,
  FOLLOW_DAMPING: 30,
  /** Lowest amount: the overshoot only gathers points gently (the shader keeps them in order). */
  MIN_AMOUNT: -0.3,
  /** Highest amount, with the spring's overshoot: PUSH × MAX_AMOUNT stays under half the radius. */
  MAX_AMOUNT: 1.15,
  /** Below this (with no speed left) the field is at rest and the shader skips the work. */
  EPSILON: 1e-3,
} as const;

export interface ScatterField {
  /** Centre in CSS px of the viewport (y down). */
  x: number;
  y: number;
  /** MIN_AMOUNT … MAX_AMOUNT; 0 means no scatter. */
  amount: number;
}

export interface ScatterFrame {
  /** The mouse or pen in CSS px of the viewport, or null when there is none. */
  pointer: { x: number; y: number } | null;
  /** Seconds since the previous frame. */
  delta: number;
  /** CSS px; speeds are measured in viewport heights per second. */
  viewportHeight: number;
}

export interface FaceScatter {
  readonly field: ScatterField;
  /** The smoothed motion boost (0..1), for the debug panel. */
  readonly motion: number;
  step: (frame: ScatterFrame) => ScatterField;
}

/** Target amount for a present pointer with motion boost `motion` (0..1). */
export function scatterTarget(motion: number): number {
  const m = Math.min(Math.max(motion, 0), 1);
  return FACE_SCATTER.IDLE_AMOUNT + (1 - FACE_SCATTER.IDLE_AMOUNT) * m;
}

/**
 * Push in px of a point `distance` px from the centre, for a field of `radius` px, a largest push
 * of `push` px and `amount`. Mirrors the vertex shader. A positive amount pushes outwards and never
 * reorders points while `push × amount ≤ radius / 2`; a negative one (the overshoot) pulls inwards
 * by at most `|amount|` of the distance, so no point is pulled through the centre.
 */
export function scatterPush(
  distance: number,
  radius: number,
  push: number,
  amount: number,
): number {
  if (radius <= 0 || amount === 0) return 0;
  const rim = 1 - Math.min(Math.max(distance / radius, 0), 1);
  return amount > 0 ? amount * push * rim * rim : amount * distance * rim;
}

export function createFaceScatter(): FaceScatter {
  let x: SpringAxis = { value: 0, velocity: 0 };
  let y: SpringAxis = { value: 0, velocity: 0 };
  let amount: SpringAxis = { value: 0, velocity: 0 };
  let motion = 0;
  let last: { x: number; y: number } | null = null;
  const field: ScatterField = { x: 0, y: 0, amount: 0 };

  const atRest = (): boolean =>
    Math.abs(amount.value) < FACE_SCATTER.EPSILON &&
    Math.abs(amount.velocity) < FACE_SCATTER.EPSILON;

  return {
    field,
    get motion() {
      return motion;
    },
    step({ pointer, delta, viewportHeight }) {
      if (!(delta > 0)) return field;
      if (pointer) {
        // A field at rest jumps to the pointer, so a returning mouse never drags a hole across
        // the face from where it left.
        if (atRest()) {
          x = { value: pointer.x, velocity: 0 };
          y = { value: pointer.y, velocity: 0 };
        }
        const speed = last
          ? Math.hypot(pointer.x - last.x, pointer.y - last.y) / delta / Math.max(viewportHeight, 1)
          : 0;
        const boost = Math.min(speed / FACE_SCATTER.FULL_SPEED, 1);
        motion = Math.max(boost, motion * Math.exp(-FACE_SCATTER.MOTION_DECAY * delta));
        last = { x: pointer.x, y: pointer.y };
        x = stepSpring(
          x,
          pointer.x,
          delta,
          FACE_SCATTER.FOLLOW_STIFFNESS,
          FACE_SCATTER.FOLLOW_DAMPING,
        );
        y = stepSpring(
          y,
          pointer.y,
          delta,
          FACE_SCATTER.FOLLOW_STIFFNESS,
          FACE_SCATTER.FOLLOW_DAMPING,
        );
      } else {
        motion = 0;
        last = null;
      }
      const target = pointer ? scatterTarget(motion) : 0;
      amount = stepSpring(
        amount,
        target,
        delta,
        FACE_SCATTER.AMOUNT_STIFFNESS,
        FACE_SCATTER.AMOUNT_DAMPING,
      );
      if (amount.value < FACE_SCATTER.MIN_AMOUNT) {
        amount = { value: FACE_SCATTER.MIN_AMOUNT, velocity: 0 };
      } else if (amount.value > FACE_SCATTER.MAX_AMOUNT) {
        amount = { value: FACE_SCATTER.MAX_AMOUNT, velocity: 0 };
      }
      field.x = x.value;
      field.y = y.value;
      field.amount = atRest() && !pointer ? 0 : amount.value;
      return field;
    },
  };
}
