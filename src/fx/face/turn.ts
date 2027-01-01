// The hero head turns towards the mouse (P1.FACE.07, tech.md §7.4). Pure, without three.js or the
// DOM: hero.ts feeds it the pointer and the frame time and applies the result as the head's yaw
// and pitch.
//
// The pointer gives a target angle (the head turns towards it; the pointer on the face means looking
// at the viewer), never the angle itself: each axis is a damped spring (k = 120,
// c = 18, unit mass, slightly underdamped) pulled towards the target, so the head eases into a new
// direction, overshoots a touch and settles. When the mouse enters the window, leaves it, or there
// is no mouse at all (touch devices), the target switches between the pointer and a slow idle sway,
// and the spring carries the head over from where it is: there is no jump.

/** Tuning of the head turn. Angles in degrees, times in seconds. */
export const FACE_TURN = {
  /** Largest turn left or right, and up or down (prd.md P1.FACE.07). */
  MAX_YAW_DEG: 25,
  MAX_PITCH_DEG: 12,
  /**
   * Distance between the pointer and the face, as a share of the viewport's width (yaw) or height
   * (pitch), at which the head reaches its full turn; closer, it turns proportionally less.
   */
  REACH: 0.5,
  /** Spring per axis: stiffness and damping for unit mass (tech.md §7.4). */
  STIFFNESS: 120,
  DAMPING: 18,
  /**
   * Without a mouse the head looks towards the copy, left of the viewer (P1.FACE.16), and sways
   * around that: small, slow and never in step on both axes.
   */
  REST_YAW_DEG: -15,
  AUTO_YAW_DEG: 4,
  AUTO_PITCH_DEG: 2,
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
 * Target angles, relative to looking at the viewer, for a pointer at `pointer` and a head whose
 * face is at `head` (both CSS px in the viewport): the head turns towards the pointer, so a pointer
 * on the face means looking at the viewer, and the further the pointer is to one side, the more
 * the head turns that way, up to the full turn at REACH of the viewport's width (or height) away.
 */
export function pointerTarget(
  pointer: { x: number; y: number },
  head: { x: number; y: number },
  viewport: { width: number; height: number },
): TurnAngles {
  const clamp = (value: number): number => Math.min(Math.max(value, -1), 1);
  const reachX = Math.max(viewport.width, 1) * FACE_TURN.REACH;
  const reachY = Math.max(viewport.height, 1) * FACE_TURN.REACH;
  return {
    yaw: FACE_TURN.MAX_YAW_DEG * DEG * clamp((pointer.x - head.x) / reachX),
    // Screen y grows downwards: a pointer above the face makes the head look up.
    pitch: FACE_TURN.MAX_PITCH_DEG * DEG * clamp((head.y - pointer.y) / reachY),
  };
}

/**
 * The model turn that makes a head at `position` (world units, on a perspective camera at
 * `cameraZ` on the z axis) look at the camera. Turn angles are added to this, so "straight ahead"
 * always means "looking at the viewer", wherever on the screen the head is placed, and the limits
 * are measured from the view the scan was sampled for (P1.FACE.03).
 */
export function facingCamera(position: { x: number; y: number }, cameraZ: number): TurnAngles {
  return {
    yaw: Math.atan2(-position.x, cameraZ),
    pitch: Math.atan2(-position.y, Math.hypot(position.x, cameraZ)),
  };
}

/** The idle sway at `time` seconds: two sines with unrelated periods, so it never loops visibly. */
export function autoTarget(time: number): TurnAngles {
  const tau = 2 * Math.PI;
  return {
    yaw:
      DEG *
      (FACE_TURN.REST_YAW_DEG +
        FACE_TURN.AUTO_YAW_DEG * Math.sin((tau * time) / FACE_TURN.AUTO_YAW_PERIOD)),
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

/** Starts in the resting pose, which is also the pose of the still portrait (P5.UP.18). */
export function createFaceTurn(): FaceTurn {
  let yaw: SpringAxis = { value: FACE_TURN.REST_YAW_DEG * DEG, velocity: 0 };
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
