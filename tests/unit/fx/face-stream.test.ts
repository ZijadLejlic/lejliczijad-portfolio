import { describe, expect, it } from 'vitest';

import { FACE_STREAM, headGone, loosePoint, streamEdge } from '@/fx/face/stream';
import streamGlsl from '@/fx/shaders/face-stream.glsl?raw';

// The stream behind the hero head (P1.FACE.16): which points are on the head and which are dust. The
// drift itself is in the shader; tests/e2e/fx-face-dissolve.spec.ts checks it in a browser.

const NOSE = 0.49;
const BACK = -0.49;
/** Every height, and both ends of the random share. */
const PLACES = [-0.7, -0.35, 0, 0.35, 0.65].flatMap((y) => [0, 0.5, 1].map((r) => [y, r] as const));

describe('loosePoint', () => {
  it('keeps the whole face on the head at rest, and the back of it loose', () => {
    for (const [y, random] of PLACES) {
      expect(loosePoint(y, 0.2, random, 0)).toBe(0);
      expect(loosePoint(y, BACK, random, 0)).toBeGreaterThan(FACE_STREAM.LEFT);
    }
  });

  it('has every point in the stream once the head is gone', () => {
    for (const [y, random] of PLACES) {
      expect(loosePoint(y, NOSE, random, 1)).toBe(1);
      expect(loosePoint(y, BACK, random, 1)).toBe(1);
    }
  });

  it('takes the ears before the nose', () => {
    expect(loosePoint(0, 0, 0.5, 0.4)).toBeGreaterThan(loosePoint(0, NOSE, 0.5, 0.4));
  });

  it('only loosens a point as more of the head goes, so both directions look the same', () => {
    let previous = 0;
    for (let gone = 0; gone <= 1; gone += 0.01) {
      const loose = loosePoint(0.1, 0.3, 0.7, gone);
      expect(loose).toBeGreaterThanOrEqual(previous);
      previous = loose;
    }
  });

  it('uses the same formula in the shader', () => {
    expect(streamGlsl).toContain(
      'float depth = p.z + uStreamWave * sin(p.y * 9.0) + uStreamJitter * (random - 0.5);',
    );
    expect(streamGlsl).toContain('smoothstep(0.0, uStreamSoft, uStreamEdge - depth)');
  });
});

describe('streamEdge', () => {
  it('runs from behind the ears to in front of the nose, clamped', () => {
    expect(streamEdge(0)).toBe(FACE_STREAM.EDGE_REST);
    expect(streamEdge(1)).toBeCloseTo(FACE_STREAM.EDGE_GONE);
    expect(streamEdge(-1)).toBe(streamEdge(0));
    expect(streamEdge(2)).toBe(streamEdge(1));
  });
});

describe('headGone', () => {
  it('is all dust before the intro and the portrait after it', () => {
    expect(headGone(0, 0)).toBe(1);
    expect(headGone(1, 0)).toBe(0);
  });

  it('follows the scroll once the head is formed', () => {
    expect(headGone(1, 0.3)).toBeCloseTo(0.3);
    expect(headGone(1, 1)).toBe(1);
  });

  it('never brings the head back when the scroll starts during the intro', () => {
    expect(headGone(0.5, 0.5)).toBeGreaterThanOrEqual(headGone(0.5, 0));
    expect(headGone(0.5, 0.5)).toBeGreaterThanOrEqual(headGone(1, 0.5));
    expect(headGone(0.5, 1)).toBe(1);
  });
});
