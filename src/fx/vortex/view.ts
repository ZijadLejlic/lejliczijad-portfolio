// The one perspective camera of the FX scene (P1.FX.08). It looks down −z at the plane of the page
// (z = 0), on which the head, the glyphs and the particles are placed in CSS px.

import { PerspectiveCamera } from 'three';

export const VORTEX_VIEW = {
  CAMERA_Z: 6.5,
  FOV: 40,
  NEAR: 0.1,
  FAR: 50,
} as const;

export function createVortexCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(VORTEX_VIEW.FOV, 1, VORTEX_VIEW.NEAR, VORTEX_VIEW.FAR);
  camera.position.set(0, 0, VORTEX_VIEW.CAMERA_Z);
  return camera;
}

/** Matches the camera to the canvas' CSS size. */
export function fitVortexCamera(camera: PerspectiveCamera, width: number, height: number): void {
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
}
