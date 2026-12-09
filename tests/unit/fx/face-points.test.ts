import { AdditiveBlending, type Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import {
  FACE_COLORS,
  FACE_LOOK,
  FACE_REFERENCE_POINTS,
  createFacePoints,
  faceDensityScale,
  luminanceLevels,
} from '@/fx/face/points';
import fragmentShader from '@/fx/shaders/face-points.frag.glsl?raw';
import vertexShader from '@/fx/shaders/face-points.vert.glsl?raw';
import { PARTICLE_COLORS, hexToRgb } from '@/fx/vortex/particles';

// The face drawer needs no WebGL to build: geometry and material are plain three.js objects.
// Drawing is covered by tests/e2e/fx-face.spec.ts.

function fakeFace(count: number, total = count) {
  const positions = new Float32Array(total * 3);
  const luminance = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    positions[i * 3] = Math.cos(i) * 0.3;
    positions[i * 3 + 1] = (i / total) * 1.4 - 0.7;
    positions[i * 3 + 2] = Math.sin(i) * 0.3 - 0.2;
    luminance[i] = i % 256;
  }
  return { positions, luminance, count };
}

describe('faceDensityScale', () => {
  it('keeps the high tier at 1 and never shrinks a denser head', () => {
    expect(faceDensityScale(FACE_REFERENCE_POINTS)).toBe(1);
    expect(faceDensityScale(FACE_REFERENCE_POINTS * 2)).toBe(1);
  });

  it('grows dots with the square root of the lost density, up to the cap', () => {
    expect(faceDensityScale(20_000)).toBeCloseTo(Math.sqrt(35_000 / 20_000));
    expect(faceDensityScale(15_000)).toBeCloseTo(Math.sqrt(35_000 / 15_000));
    // A phone (12k) is already at the cap.
    expect(faceDensityScale(12_000)).toBe(FACE_LOOK.MAX_DENSITY_SCALE);
    expect(faceDensityScale(1_000)).toBe(FACE_LOOK.MAX_DENSITY_SCALE);
    expect(faceDensityScale(0)).toBe(1);
  });
});

describe('luminanceLevels', () => {
  it('takes the 10th and 90th percentile as black and white', () => {
    const values = new Uint8Array(101).map((_, i) => i * 2); // 0, 2, …, 200
    const { low, high } = luminanceLevels(values);
    expect(low * 255).toBe(20);
    expect(high * 255).toBe(180);
  });

  it('ignores a few stray highlights', () => {
    const values = new Uint8Array(1000).fill(100);
    for (let i = 0; i < 500; i += 1) values[i] = 60;
    values[0] = 255;
    values[1] = 0;
    const { low, high } = luminanceLevels(values);
    expect(low * 255).toBe(60);
    expect(high * 255).toBe(100);
  });

  it('falls back to 0..1 for an empty or flat input', () => {
    expect(luminanceLevels(new Uint8Array(0))).toEqual({ low: 0, high: 1 });
    expect(luminanceLevels(new Uint8Array(50).fill(128))).toEqual({ low: 0, high: 1 });
  });
});

describe('createFacePoints', () => {
  it('draws one additive, depth-free point per decoded face point', () => {
    const { points } = createFacePoints({ face: fakeFace(500) });
    expect(points.geometry.getAttribute('position').count).toBe(500);
    const luminance = points.geometry.getAttribute('luminance');
    expect(luminance.count).toBe(500);
    expect(luminance.normalized).toBe(true);
    expect(points.material.blending).toBe(AdditiveBlending);
    expect(points.material.depthWrite).toBe(false);
    expect(points.material.transparent).toBe(true);
  });

  it('uploads only the first `count` points of a longer buffer', () => {
    const { points } = createFacePoints({ face: fakeFace(300, 1000) });
    expect(points.geometry.getAttribute('position').count).toBe(300);
    expect(points.geometry.getAttribute('luminance').count).toBe(300);
  });

  it('sets the density scale and luminance levels from the data', () => {
    const face = fakeFace(12_000);
    const { points } = createFacePoints({ face });
    const uniforms = points.material.uniforms;
    expect(uniforms.uDensityScale?.value).toBeCloseTo(faceDensityScale(12_000));
    const levels = luminanceLevels(face.luminance);
    expect(uniforms.uLumaLow?.value).toBe(levels.low);
    expect(uniforms.uLumaHigh?.value).toBe(levels.high);
  });

  it('passes the pixel ratio and time on update', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    face.update({ pixelRatio: 2, time: 3.5 });
    expect(face.points.material.uniforms.uPixelRatio?.value).toBe(2);
    expect(face.points.material.uniforms.uTime?.value).toBe(3.5);
  });

  it('starts with no dim and no fade, and sets the placement look (P1.FACE.10)', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    const uniforms = face.points.material.uniforms;
    expect(uniforms.uDim?.value).toBe(0);
    expect(uniforms.uFadeLow?.value).toBe(uniforms.uFadeHigh?.value);
    face.setPlacementLook({ dim: 0.55, fadeLow: -0.9, fadeHigh: -0.6 });
    expect(uniforms.uDim?.value).toBe(0.55);
    expect(uniforms.uFadeLow?.value).toBe(-0.9);
    expect(uniforms.uFadeHigh?.value).toBe(-0.6);
  });

  it('clamps the dim to 0..1', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    face.setPlacementLook({ dim: 3, fadeLow: 0, fadeHigh: 0 });
    expect(face.points.material.uniforms.uDim?.value).toBe(1);
    face.setPlacementLook({ dim: -1, fadeLow: 0, fadeHigh: 0 });
    expect(face.points.material.uniforms.uDim?.value).toBe(0);
  });

  it('frees geometry and material on dispose', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    let freed = 0;
    face.points.geometry.addEventListener('dispose', () => (freed += 1));
    face.points.material.addEventListener('dispose', () => (freed += 1));
    face.dispose();
    expect(freed).toBe(2);
  });
});

describe('face look (P1.FACE.05)', () => {
  it('uses the vortex white and grey, written as sRGB', () => {
    expect(FACE_COLORS.white).toBe(PARTICLE_COLORS.white);
    expect(FACE_COLORS.grey).toBe(PARTICLE_COLORS.grey);
    const { points } = createFacePoints({ face: fakeFace(10) });
    const white = points.material.uniforms.uColorWhite?.value as Vector3;
    expect(white.toArray()).toEqual(hexToRgb(FACE_COLORS.white));
  });

  it('shimmers slowly: even the fastest point stays under 3 cycles a second', () => {
    // Per-point speed is 0.6–1.4 × base (vertex shader); AGENTS.md §9 allows < 3 flashes/s.
    expect(FACE_LOOK.SHIMMER_SPEED * 1.4).toBeLessThan(1);
    expect(vertexShader).toContain('uShimmerSpeed * (0.6 + 0.8 * h2)');
  });

  it('keeps the shimmer subtle', () => {
    expect(FACE_LOOK.SHIMMER_ALPHA).toBeLessThanOrEqual(0.4);
    expect(FACE_LOOK.SHIMMER_SIZE).toBeLessThanOrEqual(0.2);
    expect(FACE_LOOK.SHIMMER_JITTER).toBeLessThan(0.005);
  });

  it('makes dark points smaller and fainter than bright ones', () => {
    expect(FACE_LOOK.LUMA_SIZE_MIN).toBeLessThan(1);
    expect(FACE_LOOK.LUMA_ALPHA_MIN).toBeLessThan(FACE_LOOK.LUMA_SIZE_MIN);
  });

  it('declares every material uniform in a shader, and every shader uniform in the material', () => {
    const { points } = createFacePoints({ face: fakeFace(10) });
    const declared = new Set(
      [...`${vertexShader}\n${fragmentShader}`.matchAll(/^uniform \w+ (\w+);/gm)].map((m) => m[1]),
    );
    expect(new Set(Object.keys(points.material.uniforms))).toEqual(declared);
  });
});
