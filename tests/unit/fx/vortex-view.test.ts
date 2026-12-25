import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import { poseVortex, VORTEX_VIEW } from '@/fx/vortex/view';

describe('poseVortex', () => {
  it('tilts and turns the disk and updates the world matrix (the mouse field reads it)', () => {
    const object = new Object3D();
    poseVortex(object);
    expect(object.rotation.x).toBeCloseTo(VORTEX_VIEW.TILT_X);
    expect(object.rotation.z).toBeCloseTo(VORTEX_VIEW.TURN_Z);
    expect(object.matrixWorld.elements[0]).toBeCloseTo(Math.cos(VORTEX_VIEW.TURN_Z));
  });
});
