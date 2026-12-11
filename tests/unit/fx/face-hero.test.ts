import { describe, expect, it } from 'vitest';

import {
  FACE_ANCHOR_FILL,
  boxOnScreen,
  faceBounds,
  headFrame,
  introRange,
  parseUnitShare,
  placeFace,
  placementLook,
  vortexEyeWeight,
} from '@/fx/face/hero';

// Hero head placement (P1.HOME.02): the head fills the face anchor's box on the z = 0 plane.
const CAMERA = { z: 6.5, fov: 40 };
const VIEWPORT = { width: 1000, height: 800 };
/** World units per CSS px on the z = 0 plane for CAMERA and VIEWPORT. */
const WORLD_PER_PX = (2 * CAMERA.z * Math.tan((20 * Math.PI) / 180)) / VIEWPORT.height;

describe('faceBounds', () => {
  it('measures only the first `count` points', () => {
    const positions = new Float32Array([-1, -2, 0, 3, 4, 0, 100, 100, 0]);
    expect(faceBounds(positions, 2)).toEqual({ centerX: 1, centerY: 1, width: 4, height: 6 });
  });

  it('is empty for no points', () => {
    expect(faceBounds(new Float32Array(), 0)).toEqual({
      centerX: 0,
      centerY: 0,
      width: 0,
      height: 0,
    });
  });
});

describe('placeFace', () => {
  const bounds = { centerX: 0, centerY: 0.2, width: 0.8, height: 1.4 };

  it('scales the head to the anchor height', () => {
    const box = { left: 0, top: 0, width: 400, height: 600 };
    const placed = placeFace(box, VIEWPORT, CAMERA, bounds);
    expect(placed?.scale).toBeCloseTo((600 * FACE_ANCHOR_FILL * WORLD_PER_PX) / bounds.height);
  });

  it('puts a box centred in the viewport at the origin', () => {
    const box = { left: 300, top: 200, width: 400, height: 400 };
    const placed = placeFace(box, VIEWPORT, CAMERA, { ...bounds, centerY: 0 });
    expect(placed?.x).toBeCloseTo(0);
    expect(placed?.y).toBeCloseTo(0);
  });

  it('moves the head right and up with the box (screen y grows down, world y up)', () => {
    const box = { left: 600, top: 0, width: 400, height: 400 };
    const placed = placeFace(box, VIEWPORT, CAMERA, { ...bounds, centerY: 0 });
    expect(placed?.x).toBeCloseTo(300 * WORLD_PER_PX);
    expect(placed?.y).toBeCloseTo(200 * WORLD_PER_PX);
  });

  it('offsets the model so its bounds centre, not its origin, sits in the box', () => {
    const box = { left: 300, top: 200, width: 400, height: 400 };
    const placed = placeFace(box, VIEWPORT, CAMERA, bounds);
    expect(placed?.y).toBeCloseTo(-bounds.centerY * (placed?.scale ?? 0));
  });

  it('returns null for an empty box or empty bounds', () => {
    expect(placeFace({ left: 0, top: 0, width: 0, height: 10 }, VIEWPORT, CAMERA, bounds)).toBe(
      null,
    );
    expect(
      placeFace({ left: 0, top: 0, width: 10, height: 10 }, VIEWPORT, CAMERA, {
        ...bounds,
        height: 0,
      }),
    ).toBe(null);
  });
});

describe('boxOnScreen', () => {
  it.each([
    [{ left: 900, top: 0, width: 500, height: 500 }, true],
    [{ left: 0, top: -499, width: 100, height: 500 }, true],
    [{ left: 0, top: -500, width: 100, height: 500 }, false],
    [{ left: 1000, top: 0, width: 100, height: 100 }, false],
    [{ left: 0, top: 800, width: 100, height: 100 }, false],
  ])('%o → %s', (box, expected) => {
    expect(boxOnScreen(box, VIEWPORT)).toBe(expected);
  });
});

// Placement look (P1.FACE.10): dim and bottom fade come from the anchor's custom properties.
describe('parseUnitShare', () => {
  it('reads a CSS custom property value as a 0..1 share', () => {
    expect(parseUnitShare(' 0.55')).toBe(0.55);
    expect(parseUnitShare('0')).toBe(0);
  });

  it('clamps to 0..1 and treats anything unreadable as 0', () => {
    expect(parseUnitShare('1.5')).toBe(1);
    expect(parseUnitShare('-0.2')).toBe(0);
    expect(parseUnitShare('')).toBe(0);
    expect(parseUnitShare('auto')).toBe(0);
  });
});

describe('placementLook', () => {
  const bounds = { centerX: 0, centerY: -0.2, width: 0.9, height: 1.6 };

  it('maps the fade share to model y from the bottom of the anchor box', () => {
    const anchorHeight = bounds.height / FACE_ANCHOR_FILL;
    const bottom = bounds.centerY - anchorHeight / 2;
    const look = placementLook(bounds, { dim: 0.45, fade: 0.25 });
    expect(look.dim).toBe(0.45);
    expect(look.fadeLow).toBeCloseTo(bottom);
    expect(look.fadeHigh).toBeCloseTo(bottom + 0.25 * anchorHeight);
  });

  it('puts the anchor box bottom just below the head, as placeFace fills it', () => {
    const look = placementLook(bounds, { dim: 0, fade: 0.1 });
    const headBottom = bounds.centerY - bounds.height / 2;
    expect(look.fadeLow).toBeLessThan(headBottom);
  });

  it('turns the fade off for a zero share', () => {
    const look = placementLook(bounds, { dim: 0.3, fade: 0 });
    expect(look).toEqual({ dim: 0.3, fadeLow: 0, fadeHigh: 0 });
  });
});

describe('introRange (P1.FACE.06)', () => {
  const bounds = { centerX: 0, centerY: 0.1, width: 0.8, height: 1.2 };

  it('runs from the top of the head to its bottom without a fade', () => {
    expect(introRange(bounds, null)).toEqual({ top: 0.7, bottom: -0.5 });
    expect(introRange(bounds, { dim: 0, fadeLow: 0, fadeHigh: 0 })).toEqual({
      top: 0.7,
      bottom: -0.5,
    });
  });

  it('ends at the middle of the bottom fade, so the faded neck lands last and quickly', () => {
    const range = introRange(bounds, { dim: 0, fadeLow: -0.6, fadeHigh: -0.2 });
    expect(range.top).toBeCloseTo(0.7);
    expect(range.bottom).toBeCloseTo(-0.4);
  });

  it('never puts the bottom above the top', () => {
    const range = introRange(bounds, { dim: 0, fadeLow: 0.8, fadeHigh: 1.2 });
    expect(range.bottom).toBeLessThanOrEqual(range.top);
  });
});

describe('headFrame (P1.FACE.12)', () => {
  it('is the centre of the bounds on screen and their height, in world units', () => {
    const bounds = { centerX: 0.1, centerY: -0.2, width: 0.8, height: 1.3 };
    const frame = headFrame({ x: 2, y: 0.5, scale: 3 }, bounds);
    expect(frame.x).toBeCloseTo(2.3);
    expect(frame.y).toBeCloseTo(-0.1);
    expect(frame.height).toBeCloseTo(3.9);
  });
});

describe('vortexEyeWeight (P1.FACE.12)', () => {
  it('is the glide while the head is whole', () => {
    expect(vortexEyeWeight(0, 0)).toBe(0);
    expect(vortexEyeWeight(0.4, 0)).toBeCloseTo(0.4);
    expect(vortexEyeWeight(1, 0)).toBe(1);
  });

  it('lets go of the head as it dissolves, and is home once it is gone', () => {
    expect(vortexEyeWeight(1, 0.5)).toBeCloseTo(0.5);
    expect(vortexEyeWeight(1, 1)).toBe(0);
  });

  it('starts and ends the scroll part softly (no jump at either end)', () => {
    expect(1 - vortexEyeWeight(1, 0.02)).toBeLessThan(0.002);
    expect(vortexEyeWeight(1, 0.98)).toBeLessThan(0.002);
  });

  it('goes the same way up as down: a pure function of the dissolve', () => {
    let previous = 1;
    for (let d = 0; d <= 1.0001; d += 0.01) {
      const weight = vortexEyeWeight(1, d);
      expect(weight).toBeLessThanOrEqual(previous + 1e-12);
      previous = weight;
    }
  });

  it('clamps out-of-range inputs', () => {
    expect(vortexEyeWeight(1.5, -0.5)).toBe(1);
    expect(vortexEyeWeight(-0.2, 0)).toBe(0);
  });
});
