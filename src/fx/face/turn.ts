// The hero head turns towards the mouse (P1.FACE.07, tech.md §7.4). Pure, without three.js or the
// DOM: hero.ts feeds it the pointer and the frame time and applies the result as the head's yaw
// and pitch.
//
// The pointer gives a target angle, never the angle itself: each axis is a damped spring (k = 120,
// c = 18, unit mass, slightly underdamped) pulled towards the target, so the head eases into a new
// direction, overshoots a touch and settles. When the mouse enters the window, leaves it, or there
// is no mouse at all (touch devices), the target switches between the pointer and a slow idle sway,
// and the spring carries the head over from where it is: there is no jump.

/** Tuning of the head turn. Angles in degrees, times in seconds. */
export const FACE_TURN = {
  /** Largest turn left or right, and up or down (prd.md P1.FACE.07). */
  MAX_YAW_DEG: 25,
  MAX_PITCH_DEG: 12,
  /** Spring per axis: stiffness and damping for unit mass (tech.md §7.4). */
  STIFFNESS: 120,
  DAMPING: 18,
  /**
   * Pointer distance from the head's centre, in viewport heights, at which the turn reaches
   * tanh(1) ≈ 76 % of its maximum. A soft curve, so the head never snaps against the limit.
   */
  REACH: 0.45,
  /** Idle sway when there is no mouse: small, slow and never in step on both axes. */
  AUTO_YAW_DEG: 8,
  AUTO_PITCH_DEG: 3,
  AUTO_YAW_PERIOD: 13,
  AUTO_PITCH_PERIOD: 9,
  /** Longest integration step; a longer frame is split, so the spring stays stable. */
  MAX_STEP: 1 / 240,
} as const;

const DEG = Math.PI / 180;

export interface TurnAngles {
  /** Radians. Positive yaw turns the face to the viewer's right, positive pitch looks up. */
  yaw: number;
  pitch: number;
}

export interface SpringAxis {
  value: number;
  velocity: number;
}

/**
 * Moves one spring axis `delta` seconds towards `target` (semi-implicit Euler in steps of at most
 * MAX_STEP). Returns a new axis; `delta <= 0` changes nothing.
 */
export function stepSpring(
  axis: SpringAxis,
  target: number,
  delta: number,
  stiffness: number = FACE_TURN.STIFFNESS,
  damping: number = FACE_TURN.DAMPING,
): SpringAxis {
  if (!(delta > 0)) return axis;
  const steps = Math.ceil(delta / FACE_TURN.MAX_STEP);
  const dt = delta / steps;
  let { value, velocity } = axis;
  for (let i = 0; i < steps; i += 1) {
    velocity += (stiffness * (target - value) - damping * velocity) * dt;
    value += velocity * dt;
  }
  return { value, velocity };
}

/**
 * Target angles for a pointer at `pointer` (CSS px, viewport) and a head centred at `center`. The
 * offset is measured in viewport heights on both axes, so the feel is the same on any aspect ratio.
 */
export function pointerTarget(
  pointer: { x: number; y: number },
  center: { x: number; y: number },
  viewportHeight: number,
): TurnAngles {
  const unit = Math.max(viewportHeight, 1) * FACE_TURN.REACH;
  return {
    yaw: FACE_TURN.MAX_YAW_DEG * DEG * Math.tanh((pointer.x - center.x) / unit),
    // Screen y grows downwards; a pointer above the head makes it look up.
    pitch: FACE_TURN.MAX_PITCH_DEG * DEG * Math.tanh((center.y - pointer.y) / unit),
  };
}

/** The idle sway at `time` seconds: two sines with unrelated periods, so it never loops visibly. */
export function autoTarget(time: number): TurnAngles {
  const tau = 2 * Math.PI;
  return {
    yaw: FACE_TURN.AUTO_YAW_DEG * DEG * Math.sin((tau * time) / FACE_TURN.AUTO_YAW_PERIOD),
    pitch:
      FACE_TURN.AUTO_PITCH_DEG * DEG * Math.sin((tau * time) / FACE_TURN.AUTO_PITCH_PERIOD + 1),
  };
}

export interface FaceTurn {
  readonly yaw: number;
  readonly pitch: number;
  /** Moves both springs `delta` seconds towards `target`; returns the new angles. */
  step: (target: TurnAngles, delta: number) => TurnAngles;
}

export function createFaceTurn(): FaceTurn {
  let yaw: SpringAxis = { value: 0, velocity: 0 };
  let pitch: SpringAxis = { value: 0, velocity: 0 };
  return {
    get yaw() {
      return yaw.value;
    },
    get pitch() {
      return pitch.value;
    },
    step(target, delta) {
      yaw = stepSpring(yaw, target.yaw, delta);
      pitch = stepSpring(pitch, target.pitch, delta);
      return { yaw: yaw.value, pitch: pitch.value };
    },
  };
}
