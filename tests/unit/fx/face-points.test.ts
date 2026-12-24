import {
  AdditiveBlending,
  Matrix4,
  NoBlending,
  Points,
  type ShaderMaterial,
  type Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';

import { FACE_DISSOLVE } from '@/fx/face/dissolve';
import {
  FACE_COLORS,
  FACE_LIGHT,
  FACE_LOOK,
  FACE_REFERENCE_POINTS,
  createFacePoints,
  faceDensityScale,
  luminanceLevels,
  occluderDensityScale,
  occluderEdgeScale,
  type FacePoints,
} from '@/fx/face/points';
import introGlsl from '@/fx/shaders/face-intro.glsl?raw';
import occluderFragmentShader from '@/fx/shaders/face-occluder.frag.glsl?raw';
import occluderVertexShader from '@/fx/shaders/face-occluder.vert.glsl?raw';
import fragmentShader from '@/fx/shaders/face-points.frag.glsl?raw';
import vertexShader from '@/fx/shaders/face-points.vert.glsl?raw';
import { PARTICLE_COLORS, hexToRgb } from '@/fx/vortex/particles';
import { VORTEX } from '@/fx/vortex/simulation';

// The face drawer needs no WebGL to build: geometry and material are plain three.js objects.
// Drawing is covered by tests/e2e/fx-face.spec.ts.

function fakeFace(count: number, total = count) {
  const positions = new Float32Array(total * 3);
  const luminance = new Uint8Array(total);
  const normals = new Float32Array(total * 3);
  for (let i = 0; i < total; i += 1) {
    normals[i * 3] = Math.cos(i);
    normals[i * 3 + 2] = Math.sin(i);
    positions[i * 3] = Math.cos(i) * 0.3;
    positions[i * 3 + 1] = (i / total) * 1.4 - 0.7;
    positions[i * 3 + 2] = Math.sin(i) * 0.3 - 0.2;
    luminance[i] = i % 256;
  }
  return { positions, luminance, normals, count };
}

/** The depth pre-pass that hides the far side of the head (P1.FACE.07). */
function occluderOf(face: FacePoints): Points & { material: ShaderMaterial } {
  const child = face.points.children[0];
  if (!(child instanceof Points)) throw new Error('No occluder child');
  return child as Points & { material: ShaderMaterial };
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
  it('takes the 5th and 90th percentile as black and white', () => {
    const values = new Uint8Array(101).map((_, i) => i * 2); // 0, 2, …, 200
    const { low, high } = luminanceLevels(values);
    expect(low * 255).toBe(10);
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
  it('draws one additive point per decoded face point, tested against the occluder', () => {
    const { points } = createFacePoints({ face: fakeFace(500) });
    expect(points.geometry.getAttribute('position').count).toBe(500);
    const luminance = points.geometry.getAttribute('luminance');
    expect(luminance.count).toBe(500);
    expect(luminance.normalized).toBe(true);
    expect(points.material.blending).toBe(AdditiveBlending);
    expect(points.material.depthWrite).toBe(false);
    expect(points.material.depthTest).toBe(true);
    expect(points.material.transparent).toBe(true);
  });

  it('adds a depth-only occluder that shares the geometry and the transform (P1.FACE.07)', () => {
    const face = createFacePoints({ face: fakeFace(500) });
    const occluder = occluderOf(face);
    expect(occluder.geometry).toBe(face.points.geometry);
    // Opaque: three draws it before every transparent object, so its depth is ready in time.
    expect(occluder.material.transparent).toBe(false);
    expect(occluder.material.colorWrite).toBe(false);
    expect(occluder.material.depthWrite).toBe(true);
    expect(occluder.material.blending).toBe(NoBlending);
    expect(occluder.material.uniforms.uDepthBias?.value).toBe(FACE_LOOK.OCCLUDER_BIAS);
  });

  it('keeps the shell inside the silhouette, so it hides no ear behind the cheek (P1.FACE.15)', () => {
    // A round head: a splat at n·view = facing sits radius × (1 − sin) inside the silhouette.
    const headRadius = 0.25;
    for (const count of [FACE_REFERENCE_POINTS, 12_000]) {
      const splatRadius = (FACE_LOOK.OCCLUDER_SPLAT * occluderDensityScale(count)) / 2;
      for (let facing = 0; facing <= 1; facing += 0.01) {
        const inside = headRadius * (1 - Math.sqrt(1 - facing * facing));
        // Model units; the old full-size splats stuck out by 0.015 to 0.026.
        expect(splatRadius * occluderEdgeScale(facing) - inside).toBeLessThan(0.0035);
      }
    }
    expect(occluderEdgeScale(1)).toBe(1);
    expect(occluderEdgeScale(0)).toBe(FACE_LOOK.OCCLUDER_EDGE_SIZE);
  });

  it('grows the occluder splats for tiers with fewer points, without a cap', () => {
    expect(occluderDensityScale(FACE_REFERENCE_POINTS)).toBe(1);
    expect(occluderDensityScale(FACE_REFERENCE_POINTS * 2)).toBe(1);
    expect(occluderDensityScale(FACE_REFERENCE_POINTS / 4)).toBeCloseTo(2);
    const face = createFacePoints({ face: fakeFace(12_000) });
    expect(occluderOf(face).material.uniforms.uSplatSize?.value).toBeCloseTo(
      FACE_LOOK.OCCLUDER_SPLAT * occluderDensityScale(12_000),
    );
  });

  it('keeps the deepest push (the rim of a phone splat) in front of the far side of the neck', () => {
    // Head height is 1.0; the neck is about 0.3 deep, the head about 0.6.
    const phoneRadius = (FACE_LOOK.OCCLUDER_SPLAT * occluderDensityScale(12_000)) / 2;
    const deepest = FACE_LOOK.OCCLUDER_BIAS + FACE_LOOK.OCCLUDER_SLOPE * phoneRadius;
    expect(deepest).toBeLessThan(0.25);
  });

  it('keeps front points on surfaces seen nearly edge-on (the silhouette)', () => {
    // A neighbour on a surface tilted θ away from the viewer lies tan θ × its distance behind.
    expect(Math.atan(FACE_LOOK.OCCLUDER_SLOPE) * (180 / Math.PI)).toBeGreaterThan(75);
  });

  it('uploads only the first `count` points of a longer buffer', () => {
    const { points } = createFacePoints({ face: fakeFace(300, 1000) });
    expect(points.geometry.getAttribute('position').count).toBe(300);
    expect(points.geometry.getAttribute('luminance').count).toBe(300);
    expect(points.geometry.getAttribute('normal').count).toBe(300);
  });

  it('uploads the normals from face.bin for the light (P1.FACE.14)', () => {
    const face = fakeFace(50);
    const { points } = createFacePoints({ face });
    const normal = points.geometry.getAttribute('normal');
    expect(normal.itemSize).toBe(3);
    expect(normal.getX(7)).toBeCloseTo(face.normals[21] ?? 0);
    expect(normal.getZ(7)).toBeCloseTo(face.normals[23] ?? 0);
    expect(vertexShader).toMatch(/normalMatrix \* normal/);
  });

  it('lights the head with a unit key and rim direction from the light settings', () => {
    const uniforms = createFacePoints({ face: fakeFace(10) }).points.material.uniforms;
    const key = uniforms.uLightDir?.value as Vector3;
    const rim = uniforms.uRimDir?.value as Vector3;
    expect(key.length()).toBeCloseTo(1);
    expect(rim.length()).toBeCloseTo(1);
    // Key from the upper left and in front; rim on the right, the side the key leaves dark.
    expect(key.x).toBeLessThan(0);
    expect(key.y).toBeGreaterThan(0);
    expect(key.z).toBeGreaterThan(0);
    expect(rim.x).toBeGreaterThan(0);
    expect(uniforms.uShadow?.value).toBe(FACE_LIGHT.SHADOW);
    expect(uniforms.uLightGain?.value).toBe(FACE_LIGHT.GAIN);
    expect(uniforms.uRimStrength?.value).toBe(FACE_LIGHT.RIM_STRENGTH);
  });

  it('keeps the dark side visible and the lit side near the old brightness', () => {
    expect(FACE_LIGHT.SHADOW).toBeGreaterThanOrEqual(0.1);
    expect(FACE_LIGHT.SHADOW).toBeLessThan(1);
    expect(FACE_LIGHT.GAIN).toBeGreaterThanOrEqual(1);
    expect(FACE_LIGHT.GAIN).toBeLessThanOrEqual(1.6);
    expect(FACE_LIGHT.WRAP).toBeGreaterThan(0);
    // A thin rim: at 60° from the viewer it is already under a sixth of its peak.
    expect(Math.pow(1 - Math.cos(Math.PI / 3), FACE_LIGHT.RIM_POWER)).toBeLessThan(1 / 6);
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

  it('passes the pixel ratio, time, viewport and drawing buffer height on update', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    face.update({ pixelRatio: 2, time: 3.5, viewportWidth: 1280, viewportHeight: 800 });
    expect(face.points.material.uniforms.uPixelRatio?.value).toBe(2);
    expect(face.points.material.uniforms.uTime?.value).toBe(3.5);
    expect(face.points.material.uniforms.uViewport?.value.toArray()).toEqual([1280, 800]);
    expect(occluderOf(face).material.uniforms.uViewportHeight?.value).toBe(1600);
  });

  it('starts without a scatter and sets the scatter field (P1.FACE.08)', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    const uniforms = face.points.material.uniforms;
    expect(uniforms.uScatterAmount?.value).toBe(0);
    face.setScatter({ x: 900, y: 300, amount: 0.8, radius: 96, push: 40, lift: 0.04 });
    expect(uniforms.uScatterCenter?.value.toArray()).toEqual([900, 300]);
    expect(uniforms.uScatterAmount?.value).toBe(0.8);
    expect(uniforms.uScatterRadius?.value).toBe(96);
    expect(uniforms.uScatterPush?.value).toBe(40);
    expect(uniforms.uScatterLift?.value).toBe(0.04);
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

  it('frees geometry and both materials on dispose', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    let freed = 0;
    face.points.geometry.addEventListener('dispose', () => (freed += 1));
    face.points.material.addEventListener('dispose', () => (freed += 1));
    occluderOf(face).material.addEventListener('dispose', () => (freed += 1));
    face.dispose();
    expect(freed).toBe(3);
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
      [...`${introGlsl}\n${vertexShader}\n${fragmentShader}`.matchAll(/^uniform \w+ (\w+);/gm)].map(
        (m) => m[1],
      ),
    );
    expect(new Set(Object.keys(points.material.uniforms))).toEqual(declared);
  });

  it('declares every occluder uniform in its shaders, and the other way round', () => {
    const occluder = occluderOf(createFacePoints({ face: fakeFace(10) }));
    const declared = new Set(
      [
        ...`${introGlsl}\n${occluderVertexShader}\n${occluderFragmentShader}`.matchAll(
          /^uniform \w+ (\w+);/gm,
        ),
      ].map((m) => m[1]),
    );
    expect(new Set(Object.keys(occluder.material.uniforms))).toEqual(declared);
  });
});

describe('intro uniforms (P1.FACE.06)', () => {
  it('starts formed, so a head without an intro is drawn in place', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    expect(face.points.material.uniforms.uForm?.value).toBe(1);
  });

  it('prepends the shared intro chunk to both vertex stages', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    expect(face.points.material.vertexShader.startsWith(introGlsl)).toBe(true);
    expect(occluderOf(face).material.vertexShader.startsWith(introGlsl)).toBe(true);
  });

  it('moves the points and their depth shell with one write', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    face.setIntro({ form: 0.25, top: 0.6, bottom: -0.2 });
    const occluder = occluderOf(face).material.uniforms;
    for (const uniforms of [face.points.material.uniforms, occluder]) {
      expect(uniforms.uForm?.value).toBe(0.25);
      expect(uniforms.uIntroTop?.value).toBe(0.6);
      expect(uniforms.uIntroBottom?.value).toBe(-0.2);
    }
    face.setIntro({ form: 4, top: 0.6, bottom: -0.2 });
    expect(face.points.material.uniforms.uForm?.value).toBe(1);
  });

  it('starts the flights in the vortex disk it is given', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    const matrix = new Matrix4().makeTranslation(1, 2, 3);
    face.setVortexFrame(matrix);
    const value = face.points.material.uniforms.uVortexMatrix?.value as Matrix4;
    expect(value.equals(matrix)).toBe(true);
    expect(value).not.toBe(matrix);
    expect(face.points.material.uniforms.uDiskOuter?.value).toBe(VORTEX.OUTER_RADIUS);
  });

  it('hides the shell of a point until it has landed', () => {
    expect(occluderVertexShader).toContain('float h = hash13(position * 1000.0);');
    expect(occluderVertexShader).toContain('introPointForm(position, h) < 1.0');
    expect(vertexShader).toContain('introPointForm(position, h)');
    expect(vertexShader).toContain('float h = hash13(position * 1000.0);');
  });
});

describe('dissolve uniforms (P1.FACE.09)', () => {
  it('starts whole, so a head that is not scrolled away is drawn in place', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    expect(face.points.material.uniforms.uDissolve?.value).toBe(0);
    expect(face.points.material.uniforms.uDissolveStagger?.value).toBe(FACE_DISSOLVE.STAGGER);
    expect(face.points.material.uniforms.uDissolveSpin?.value).toBe(FACE_DISSOLVE.SPIN);
  });

  it('moves the points and their depth shell with one write, clamped to 0..1', () => {
    const face = createFacePoints({ face: fakeFace(10) });
    face.setDissolve(0.4);
    expect(face.points.material.uniforms.uDissolve?.value).toBe(0.4);
    expect(occluderOf(face).material.uniforms.uDissolve?.value).toBe(0.4);
    face.setDissolve(-1);
    expect(face.points.material.uniforms.uDissolve?.value).toBe(0);
    face.setDissolve(3);
    expect(face.points.material.uniforms.uDissolve?.value).toBe(1);
  });

  it('runs the same per-point window in the visible pass and in the depth shell', () => {
    expect(vertexShader).toContain('dissolvePointForm(position, h)');
    expect(occluderVertexShader).toContain('dissolvePointForm(position, h) > 0.0');
  });
});
