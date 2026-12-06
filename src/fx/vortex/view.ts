// Where the vortex sits on screen: one perspective camera and the pose of the disk. The disk is
// tilted and turned like hero mockup C (docs/design/p1-ds-01: tilt 0.3, rotate −24°). These are
// the values the vortex was approved with on /_dev/fx (P1.FX.08–P1.FX.11) and the poster was shot
// from (P1.FX.03); the final per-breakpoint placement comes with P1.FX.12 and P1.FACE.10.

import { PerspectiveCamera, type Object3D } from 'three';

export const VORTEX_VIEW = {
  CAMERA_Z: 6.5,
  FOV: 40,
  NEAR: 0.1,
  FAR: 50,
  TILT_X: 0.32,
  TURN_Z: -0.42,
} as const;

export function createVortexCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(VORTEX_VIEW.FOV, 1, VORTEX_VIEW.NEAR, VORTEX_VIEW.FAR);
  camera.position.set(0, 0, VORTEX_VIEW.CAMERA_Z);
  return camera;
}

/** Applies the disk pose to the drawn particles. */
export function poseVortex(object: Object3D): void {
  object.rotation.set(VORTEX_VIEW.TILT_X, 0, VORTEX_VIEW.TURN_Z);
}

/** Matches the camera to the canvas' CSS size. */
export function fitVortexCamera(camera: PerspectiveCamera, width: number, height: number): void {
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
}
