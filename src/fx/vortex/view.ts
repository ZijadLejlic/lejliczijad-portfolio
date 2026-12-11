// Where the vortex sits on screen: one perspective camera and the pose of the disk. The disk is
// tilted and turned like hero mockup C (docs/design/p1-ds-01: tilt 0.3, rotate −24°). These are
// the values the vortex was approved with on /_dev/fx (P1.FX.08–P1.FX.11) and the poster was shot
// from (P1.FX.03).
//
// In the Home hero the disk moves onto the head (P1.FACE.12; on the phone too since P1.FACE.13):
// its centre goes to the head, it grows so the head sits in its eye, and it opens up so the
// particles circle around the head instead of cutting through the chin and neck. hero.ts decides how much of that pose
// applies (0 = the default pose above, 1 = fully around the head) and blendVortexPose() mixes the
// two, so the disk glides between them as the head forms and as it dissolves on scroll.

import { PerspectiveCamera, type Object3D } from 'three';

export const VORTEX_VIEW = {
  CAMERA_Z: 6.5,
  FOV: 40,
  NEAR: 0.1,
  FAR: 50,
  TILT_X: 0.32,
  TURN_Z: -0.42,
} as const;

/**
 * The disk around the hero head (P1.FACE.12). Lengths are shares of the head's height on screen
 * (world units at z = 0), angles radians.
 */
export const VORTEX_EYE = {
  /** The eye's centre above the centre of the head's bounds (the bounds include the shoulders). */
  RAISE: 0.12,
  /** The eye's centre in front of (+) or behind (−) the z = 0 plane through the head. */
  DEPTH: 0,
  /** Disk scale per unit of head height (the disk's own units: ring at 1.2, rim at 2.6). */
  SCALE: 0.42,
  /**
   * Tilt of the disk around x: more open than the default 0.32, so the ring reads as an orbit
   * around the head. Its far half passes behind the head and is hidden by the head's depth
   * occluder (P1.FACE.07); its near half passes below the chin.
   */
  TILT_X: 0.7,
  /** Turn of the disk in the screen plane. */
  TURN_Z: -0.3,
  /** Radius of the clear eye in the disk's own units, and how soft its edge is (share of it). */
  EYE_RADIUS: 0.72,
  EYE_SOFT: 0.6,
} as const;

export interface VortexPose {
  x: number;
  y: number;
  z: number;
  tiltX: number;
  turnZ: number;
  scale: number;
  /** Radius of the clear eye (disk units); 0 = no eye. */
  eye: number;
}

export const DEFAULT_VORTEX_POSE: Readonly<VortexPose> = {
  x: 0,
  y: 0,
  z: 0,
  tiltX: VORTEX_VIEW.TILT_X,
  turnZ: VORTEX_VIEW.TURN_Z,
  scale: 1,
  eye: 0,
};

/** The head on screen, in world units at z = 0: the centre of its bounds and their height. */
export interface HeadFrame {
  x: number;
  y: number;
  height: number;
}

/**
 * The pose that puts the head in the eye of the vortex. The camera sees a disk above the middle of
 * the screen from below, which lifts its near half onto the face; on the phone, where the head sits
 * high (P1.FACE.13), it crossed the mouth. So the tilt grows by the angle the camera (at `cameraZ`)
 * looks up at the eye, and the ring reads the same wherever the head is. On tablet and desktop the
 * head is near the middle and that angle is ~0.03 rad.
 */
export function heroVortexPose(
  head: HeadFrame,
  cameraZ: number = VORTEX_VIEW.CAMERA_Z,
): VortexPose {
  const y = head.y + VORTEX_EYE.RAISE * head.height;
  const z = VORTEX_EYE.DEPTH * head.height;
  return {
    x: head.x,
    y,
    z,
    tiltX: VORTEX_EYE.TILT_X + Math.atan2(y, cameraZ - z),
    turnZ: VORTEX_EYE.TURN_Z,
    scale: VORTEX_EYE.SCALE * head.height,
    eye: VORTEX_EYE.EYE_RADIUS,
  };
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Mixes the default pose (t = 0) and `target` (t = 1); t is clamped. The scale mixes in log space,
 * so the disk grows at an even rate instead of rushing through the small sizes.
 */
export function blendVortexPose(
  target: VortexPose,
  t: number,
  from: Readonly<VortexPose> = DEFAULT_VORTEX_POSE,
): VortexPose {
  const k = Math.min(Math.max(t, 0), 1);
  return {
    x: mix(from.x, target.x, k),
    y: mix(from.y, target.y, k),
    z: mix(from.z, target.z, k),
    tiltX: mix(from.tiltX, target.tiltX, k),
    turnZ: mix(from.turnZ, target.turnZ, k),
    scale: Math.exp(mix(Math.log(from.scale), Math.log(target.scale), k)),
    eye: mix(from.eye, target.eye, k),
  };
}

export function createVortexCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(VORTEX_VIEW.FOV, 1, VORTEX_VIEW.NEAR, VORTEX_VIEW.FAR);
  camera.position.set(0, 0, VORTEX_VIEW.CAMERA_Z);
  return camera;
}

/** Applies a disk pose (the default one without `pose`) to the drawn particles. */
export function poseVortex(
  object: Object3D,
  pose: Readonly<VortexPose> = DEFAULT_VORTEX_POSE,
): void {
  object.position.set(pose.x, pose.y, pose.z);
  object.rotation.set(pose.tiltX, 0, pose.turnZ);
  object.scale.setScalar(pose.scale);
  object.updateMatrixWorld();
}

/** Matches the camera to the canvas' CSS size. */
export function fitVortexCamera(camera: PerspectiveCamera, width: number, height: number): void {
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
}
