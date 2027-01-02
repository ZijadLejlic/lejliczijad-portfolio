import { readFileSync } from 'node:fs';

import { AdditiveBlending, type Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

import fragmentShader from '@/fx/shaders/vortex-points.frag.glsl?raw';
import vertexShader from '@/fx/shaders/vortex-points.vert.glsl?raw';
import { createOrbit } from '@/fx/vortex/orbit';
import {
  PARTICLE_COLORS,
  PARTICLE_GRID,
  PARTICLE_LOOK,
  createVortexParticles,
  hexToRgb,
  orbitGain,
  particleReferences,
} from '@/fx/vortex/particles';

// The drawer needs no WebGL to build: geometry and material are plain three.js objects. Drawing
// itself is covered by tests/e2e/fx-page-shapes.spec.ts and home-orbit.spec.ts.

describe('particleReferences', () => {
  it('points every particle at the centre of its own cell, row by row', () => {
    const refs = particleReferences({ width: 4, height: 2 });
    expect(Array.from(refs)).toEqual([
      0.125, 0.25, 0.375, 0.25, 0.625, 0.25, 0.875, 0.25, 0.125, 0.75, 0.375, 0.75, 0.625, 0.75,
      0.875, 0.75,
    ]);
  });

  it('has one reference per particle of the high tier', () => {
    expect(particleReferences(PARTICLE_GRID.high)).toHaveLength(512 * 256 * 2);
  });
});

describe('orbitGain', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps the high tier as tuned and brightens the smaller ones', () => {
    expect(orbitGain(PARTICLE_GRID.high)).toBe(1);
    expect(orbitGain(PARTICLE_GRID.medium)).toBeCloseTo(Math.SQRT2, 6);
    expect(orbitGain(PARTICLE_GRID.low)).toBeCloseTo(Math.sqrt(8), 6);
  });

  it('follows the tier', () => {
    vi.stubGlobal('document', { body: {}, querySelector: () => null, querySelectorAll: () => [] });
    const orbit = createOrbit({ present: false, ndcX: 0, ndcY: 0 }).uniforms;
    const particles = createVortexParticles({ quality: 'high', orbit });
    expect(orbit.uOrbitGain.value).toBe(1);
    particles.setQuality('low');
    expect(orbit.uOrbitGain.value).toBeCloseTo(Math.sqrt(8), 6);
  });
});

const FRAME = { pixelRatio: 1, time: 0, intensity: 1 };

describe('createVortexParticles', () => {
  it('draws one additive, depth-free point per particle', () => {
    const { points } = createVortexParticles({ quality: 'low' });
    expect(points.geometry.getAttribute('reference').count).toBe(128 * 128);
    expect(points.geometry.getAttribute('position').count).toBe(128 * 128);
    expect(points.material.blending).toBe(AdditiveBlending);
    expect(points.material.depthWrite).toBe(false);
    expect(points.frustumCulled).toBe(false);
    expect(points.material.index0AttributeName).toBe('reference');
  });

  it('depth tests only while something in the scene can hide it (P1.FACE.16)', () => {
    const particles = createVortexParticles({ quality: 'low' });
    const { material } = particles.points;
    expect(material.depthTest).toBe(false);
    particles.setBehindHead(true);
    expect(material.depthTest).toBe(true);
    // A project picture and the head do not switch each other off.
    particles.setBehindPicture(true);
    particles.setBehindHead(false);
    expect(material.depthTest).toBe(true);
    particles.setBehindPicture(false);
    expect(material.depthTest).toBe(false);
  });

  it('passes the time of the loop and the pixel ratio to the shader', () => {
    const particles = createVortexParticles({ quality: 'low' });
    particles.update({ pixelRatio: 2, time: 12.5, intensity: 1 });
    const { uniforms } = particles.points.material;
    expect(particles.points.visible).toBe(true);
    expect(uniforms.uPixelRatio?.value).toBe(2);
    expect(uniforms.uTime?.value).toBe(12.5);
  });

  it('draws nothing at an intensity of 0', () => {
    const particles = createVortexParticles({ quality: 'low' });
    particles.update({ ...FRAME, intensity: 0 });
    expect(particles.ready).toBe(true);
    expect(particles.points.visible).toBe(false);
  });

  it('switches to a program only once it has compiled, and compiles each once (P5.UP.15)', async () => {
    const finish: (() => void)[] = [];
    const compile = vi.fn(() => new Promise<void>((resolve) => finish.push(resolve)));
    const particles = createVortexParticles({ quality: 'low', compile });

    expect(particles.use('page')).toBe(false);
    expect(particles.use('page')).toBe(false);
    expect(compile).toHaveBeenCalledTimes(1);
    particles.update(FRAME);
    expect(particles.ready).toBe(false);
    expect(particles.points.visible).toBe(false);

    finish[0]?.();
    await Promise.resolve();
    expect(particles.use('page')).toBe(true);
    expect(particles.ready).toBe(true);
    expect(particles.points.material.defines).toEqual({ PAGE_SHAPE: 1 });
    const { uniforms } = particles.points.material;

    // The first way to Home: the page program stays on until the other one is there.
    expect(particles.use('home')).toBe(false);
    expect(particles.ready).toBe(true);
    particles.prepare();
    expect(compile).toHaveBeenCalledTimes(2);
    finish[1]?.();
    await Promise.resolve();
    expect(particles.use('home')).toBe(true);
    expect(particles.points.material.defines).toEqual({});
    expect(particles.points.material.uniforms).toBe(uniforms);
  });

  it('does not wait for a program that cannot compile: three reports it when it draws', async () => {
    const compile = () => Promise.reject(new Error('lost'));
    const particles = createVortexParticles({ quality: 'low', compile });
    particles.use('home');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(particles.use('home')).toBe(true);
  });

  it('rebuilds the geometry only when the tier changes', () => {
    const particles = createVortexParticles({ quality: 'high' });
    const before = particles.points.geometry;
    const dispose = vi.spyOn(before, 'dispose');
    expect(particles.count).toBe(512 * 256);

    particles.setQuality('high');
    expect(particles.points.geometry).toBe(before);

    particles.setQuality('medium');
    expect(dispose).toHaveBeenCalledOnce();
    expect(particles.count).toBe(256 * 256);
    expect(particles.points.geometry.getAttribute('reference').count).toBe(256 * 256);
  });

  it('takes uDim from the FX state', () => {
    const state = {
      writeUniforms: (uniforms: Partial<Record<string, { value: number }>>) => {
        const dim = uniforms.uDim;
        if (dim) dim.value = 0.35;
      },
    };
    const particles = createVortexParticles({ quality: 'low', state });
    particles.update(FRAME);
    expect(particles.points.material.uniforms.uDim?.value).toBe(0.35);
  });

  it('frees geometry and material on dispose', () => {
    const particles = createVortexParticles({ quality: 'low' });
    let freed = 0;
    particles.points.geometry.addEventListener('dispose', () => (freed += 1));
    particles.points.material.addEventListener('dispose', () => (freed += 1));
    particles.dispose();
    expect(freed).toBe(2);
  });
});

describe('particle look (P1.FX.09)', () => {
  it('uses the colours from tokens.css', () => {
    const css = readFileSync(new URL('../../../src/styles/tokens.css', import.meta.url), 'utf8');
    const token = (name: string): string | undefined =>
      new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)?.[1]?.toLowerCase();
    expect(PARTICLE_COLORS.white).toBe(token('color-text'));
    expect(PARTICLE_COLORS.grey).toBe(token('color-text-muted'));
    expect(PARTICLE_COLORS.accent).toBe(token('color-accent'));
  });

  it('keeps about 3 % accent particles', () => {
    expect(PARTICLE_LOOK.ACCENT_RATIO).toBeGreaterThanOrEqual(0.02);
    expect(PARTICLE_LOOK.ACCENT_RATIO).toBeLessThanOrEqual(0.04);
  });

  it('parses #rrggbb into sRGB components', () => {
    expect(hexToRgb('#4d7cff')).toEqual([0x4d / 255, 0x7c / 255, 1]);
    expect(() => hexToRgb('#4d7')).toThrow(/#rrggbb/);
  });

  it('writes the colours to the shader as sRGB, without linear conversion', () => {
    const { points } = createVortexParticles({ quality: 'low' });
    const accent = points.material.uniforms.uColorAccent?.value as Vector3;
    expect(accent.toArray()).toEqual(hexToRgb(PARTICLE_COLORS.accent));
  });

  it('declares every material uniform in a shader, and every shader uniform in the material', () => {
    const { points } = createVortexParticles({ quality: 'low' });
    const declared = new Set(
      [...`${vertexShader}\n${fragmentShader}`.matchAll(/^uniform \w+ (\w+);/gm)].map((m) => m[1]),
    );
    expect(new Set(Object.keys(points.material.uniforms))).toEqual(declared);
  });
});

describe('section intensity', () => {
  it.each(['high', 'medium', 'low'] as const)(
    'scales opacity without replacing %s buffers',
    (tier) => {
      const particles = createVortexParticles({ quality: tier });
      const { geometry, material } = particles.points;
      const dispose = vi.spyOn(geometry, 'dispose');
      for (const intensity of [1, 0.75, 0.3, 0.85, 1]) {
        particles.update({ ...FRAME, intensity });
        expect(material.uniforms.uOpacity?.value).toBeCloseTo(PARTICLE_LOOK.OPACITY * intensity);
        expect(particles.points.geometry).toBe(geometry);
      }
      expect(dispose).not.toHaveBeenCalled();
      particles.dispose();
      expect(dispose).toHaveBeenCalledOnce();
    },
  );
});
