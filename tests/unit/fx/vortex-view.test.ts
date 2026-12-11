import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import {
  blendVortexPose,
  DEFAULT_VORTEX_POSE,
  heroVortexPose,
  poseVortex,
  VORTEX_EYE,
  VORTEX_VIEW,
  type VortexPose,
} from '@/fx/vortex/view';

const head = { x: 2.4, y: 0.3, height: 4.5 };

describe('heroVortexPose (P1.FACE.12)', () => {
  it('centres the disk on the head, raised towards the face', () => {
    const pose = heroVortexPose(head);
    expect(pose.x).toBe(head.x);
    expect(pose.y).toBeCloseTo(head.y + VORTEX_EYE.RAISE * head.height);
    expect(pose.z).toBeCloseTo(VORTEX_EYE.DEPTH * head.height);
  });

  it('scales the disk with the head, so the head sits in the eye on every breakpoint', () => {
    expect(heroVortexPose(head).scale).toBeCloseTo(VORTEX_EYE.SCALE * head.height);
    expect(heroVortexPose({ ...head, height: 2 }).scale).toBeCloseTo(VORTEX_EYE.SCALE * 2);
  });

  it('opens the eye wide enough to hold the head between it and the ring', () => {
    const pose = heroVortexPose(head);
    // The eye is inside the ring (1.2 disk units), so the particles still circle the head.
    expect(pose.eye).toBe(VORTEX_EYE.EYE_RADIUS);
    expect(pose.eye).toBeLessThan(1.2);
    // On screen the eye's radius covers at least the head's half height (with the shoulders cut).
    expect(pose.eye * pose.scale).toBeGreaterThan(head.height * 0.25);
  });

  it('tilts the disk more open than the default pose', () => {
    expect(heroVortexPose(head).tiltX).toBeGreaterThan(VORTEX_VIEW.TILT_X);
  });

  it('tilts by the angle the camera looks up or down at the eye (P1.FACE.13)', () => {
    const centred = { x: 0, y: -VORTEX_EYE.RAISE * head.height, height: head.height };
    // An eye on the camera's axis keeps the plain tilt.
    expect(heroVortexPose(centred).tiltX).toBeCloseTo(VORTEX_EYE.TILT_X);
    // A head high on a phone screen: the camera looks up, so the disk tilts further, and its near
    // half stays below the chin.
    const high = heroVortexPose({ ...centred, y: centred.y + 1 });
    expect(high.tiltX).toBeCloseTo(VORTEX_EYE.TILT_X + Math.atan2(1, VORTEX_VIEW.CAMERA_Z));
    const low = heroVortexPose({ ...centred, y: centred.y - 1 });
    expect(low.tiltX).toBeLessThan(VORTEX_EYE.TILT_X);
    // A camera further away sees a smaller angle.
    expect(heroVortexPose({ ...centred, y: centred.y + 1 }, 20).tiltX).toBeLessThan(high.tiltX);
  });
});

describe('blendVortexPose', () => {
  const target = heroVortexPose(head);

  it('is the default pose at 0 and the target at 1', () => {
    expect(blendVortexPose(target, 0)).toEqual(DEFAULT_VORTEX_POSE);
    const end = blendVortexPose(target, 1);
    for (const key of Object.keys(target) as (keyof VortexPose)[]) {
      expect(end[key]).toBeCloseTo(target[key]);
    }
  });

  it('clamps the weight', () => {
    expect(blendVortexPose(target, -1)).toEqual(blendVortexPose(target, 0));
    expect(blendVortexPose(target, 2)).toEqual(blendVortexPose(target, 1));
  });

  it('grows the disk at an even rate (log space)', () => {
    const mid = blendVortexPose(target, 0.5).scale;
    expect(mid).toBeCloseTo(Math.sqrt(DEFAULT_VORTEX_POSE.scale * target.scale));
  });

  it('moves every value monotonically, so the glide never doubles back', () => {
    let previous = blendVortexPose(target, 0);
    for (let t = 0.05; t <= 1.0001; t += 0.05) {
      const next = blendVortexPose(target, t);
      for (const key of Object.keys(target) as (keyof VortexPose)[]) {
        const direction = Math.sign(target[key] - DEFAULT_VORTEX_POSE[key]);
        expect((next[key] - previous[key]) * direction).toBeGreaterThanOrEqual(-1e-12);
      }
      previous = next;
    }
  });
});

describe('poseVortex', () => {
  it('applies the default pose without arguments', () => {
    const object = new Object3D();
    object.position.set(1, 2, 3);
    object.scale.setScalar(4);
    poseVortex(object);
    expect(object.position.toArray()).toEqual([0, 0, 0]);
    expect(object.rotation.x).toBeCloseTo(VORTEX_VIEW.TILT_X);
    expect(object.rotation.z).toBeCloseTo(VORTEX_VIEW.TURN_Z);
    expect(object.scale.x).toBe(1);
  });

  it('applies a pose and updates the world matrix (the mouse field and the face read it)', () => {
    const object = new Object3D();
    const pose = heroVortexPose(head);
    poseVortex(object, pose);
    expect(object.position.toArray()).toEqual([pose.x, pose.y, pose.z]);
    expect(object.scale.y).toBeCloseTo(pose.scale);
    expect(object.matrixWorld.elements[12]).toBeCloseTo(pose.x);
    expect(object.matrixWorld.elements[13]).toBeCloseTo(pose.y);
  });
});
