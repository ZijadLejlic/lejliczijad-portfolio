import { readFileSync } from 'node:fs';

import { AdditiveBlending, type Texture, type Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

import fragmentShader from '@/fx/shaders/vortex-points.frag.glsl?raw';
import vertexShader from '@/fx/shaders/vortex-points.vert.glsl?raw';
import { createOrbit } from '@/fx/vortex/orbit';
import {
  PARTICLE_COLORS,
  PARTICLE_LOOK,
  createVortexParticles,
  hexToRgb,
  orbitGain,
  particleReferences,
} from '@/fx/vortex/particles';
import { SIMULATION_SIZE, type SimulationSize } from '@/fx/vortex/simulation';

// The drawer needs no WebGL to build: geometry and material are plain three.js objects. Drawing
// itself is covered by tests/e2e/fx-vortex.spec.ts.

describe('particleReferences', () => {
  it('points every particle at the centre of its own texel, row by row', () => {
    const refs = particleReferences({ width: 4, height: 2 });
    expect(Array.from(refs)).toEqual([
      0.125, 0.25, 0.375, 0.25, 0.625, 0.25, 0.875, 0.25, 0.125, 0.75, 0.375, 0.75, 0.625, 0.75,
      0.875, 0.75,
    ]);
  });

  it('has one reference per particle of the high tier', () => {
    expect(particleReferences(SIMULATION_SIZE.high)).toHaveLength(512 * 256 * 2);
  });
});

describe('orbitGain', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps the high tier as tuned and brightens the smaller ones', () => {
    expect(orbitGain(SIMULATION_SIZE.high)).toBe(1);
    expect(orbitGain(SIMULATION_SIZE.medium)).toBeCloseTo(Math.SQRT2, 6);
    expect(orbitGain(SIMULATION_SIZE.low)).toBeCloseTo(Math.sqrt(8), 6);
  });

  it('follows the tier when the simulation is rebuilt', () => {
    vi.stubGlobal('document', { body: {}, querySelector: () => null, querySelectorAll: () => [] });
    const simulation = fakeSimulation(SIMULATION_SIZE.high);
    const orbit = createOrbit({ present: false, ndcX: 0, ndcY: 0 }).uniforms;
    const { update } = createVortexParticles({ simulation, orbit });
    expect(orbit.uOrbitGain.value).toBe(1);
    simulation.size = SIMULATION_SIZE.low;
    simulation.generation += 1;
    update(1);
    expect(orbit.uOrbitGain.value).toBeCloseTo(Math.sqrt(8), 6);
  });
});

function fakeSimulation(size: SimulationSize) {
  return {
    size,
    generation: 1,
    positionTexture: null as Texture | null,
  };
}

describe('createVortexParticles', () => {
  it('draws one additive, depth-free point per particle', () => {
    const simulation = fakeSimulation(SIMULATION_SIZE.low);
    const { points } = createVortexParticles({ simulation });
    expect(points.geometry.getAttribute('reference').count).toBe(128 * 128);
    expect(points.geometry.getAttribute('position').count).toBe(128 * 128);
    expect(points.material.blending).toBe(AdditiveBlending);
    expect(points.material.depthWrite).toBe(false);
    expect(points.frustumCulled).toBe(false);
    expect(points.material.index0AttributeName).toBe('reference');
  });

  it('depth tests only while something in the scene can hide it (P1.FACE.16)', () => {
    const particles = createVortexParticles({ simulation: fakeSimulation(SIMULATION_SIZE.low) });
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

  it('hides itself while the simulation has no positions', () => {
    const simulation = fakeSimulation(SIMULATION_SIZE.low);
    const particles = createVortexParticles({ simulation });
    particles.update(2);
    expect(particles.points.visible).toBe(false);

    const texture = { isTexture: true } as unknown as Texture;
    simulation.positionTexture = texture;
    particles.update(2);
    expect(particles.points.visible).toBe(true);
    expect(particles.points.material.uniforms.texturePosition?.value).toBe(texture);
    expect(particles.points.material.uniforms.uPixelRatio?.value).toBe(2);
  });

  it('draws nothing at an intensity of 0', () => {
    const simulation = fakeSimulation(SIMULATION_SIZE.low);
    simulation.positionTexture = { isTexture: true } as unknown as Texture;
    const particles = createVortexParticles({ simulation });
    particles.update(1, 0);
    expect(particles.ready).toBe(true);
    expect(particles.points.visible).toBe(false);
  });

  it('switches to a program only once it has compiled, and compiles each once (P5.UP.15)', async () => {
    const simulation = fakeSimulation(SIMULATION_SIZE.low);
    simulation.positionTexture = { isTexture: true } as unknown as Texture;
    const finish: (() => void)[] = [];
    const compile = vi.fn(() => new Promise<void>((resolve) => finish.push(resolve)));
    const particles = createVortexParticles({ simulation, compile });

    expect(particles.use('page')).toBe(false);
    expect(particles.use('page')).toBe(false);
    expect(compile).toHaveBeenCalledTimes(1);
    particles.update(1);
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
    const simulation = fakeSimulation(SIMULATION_SIZE.low);
    const compile = () => Promise.reject(new Error('lost'));
    const particles = createVortexParticles({ simulation, compile });
    particles.use('home');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(particles.use('home')).toBe(true);
  });

  it('rebuilds the geometry when the simulation changes size', () => {
    const simulation = fakeSimulation(SIMULATION_SIZE.high);
    const particles = createVortexParticles({ simulation });
    const before = particles.points.geometry;

    simulation.generation = 2; // same size: a restore, geometry stays
    particles.update(1);
    expect(particles.points.geometry).toBe(before);

    simulation.size = SIMULATION_SIZE.medium;
    simulation.generation = 3;
    particles.update(1);
    expect(particles.points.geometry).not.toBe(before);
    expect(particles.points.geometry.getAttribute('reference').count).toBe(256 * 256);
  });

  it('takes uDim from the FX state', () => {
    const simulation = fakeSimulation(SIMULATION_SIZE.low);
    const state = {
      writeUniforms: (uniforms: Partial<Record<string, { value: number }>>) => {
        const dim = uniforms.uDim;
        if (dim) dim.value = 0.35;
      },
    };
    const particles = createVortexParticles({ simulation, state });
    particles.update(1);
    expect(particles.points.material.uniforms.uDim?.value).toBe(0.35);
  });

  it('frees geometry and material on dispose', () => {
    const particles = createVortexParticles({ simulation: fakeSimulation(SIMULATION_SIZE.low) });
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
    const { points } = createVortexParticles({ simulation: fakeSimulation(SIMULATION_SIZE.low) });
    const accent = points.material.uniforms.uColorAccent?.value as Vector3;
    expect(accent.toArray()).toEqual(hexToRgb(PARTICLE_COLORS.accent));
  });

  it('declares every material uniform in a shader, and every shader uniform in the material', () => {
    const { points } = createVortexParticles({ simulation: fakeSimulation(SIMULATION_SIZE.low) });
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
      const simulation = fakeSimulation(SIMULATION_SIZE[tier]);
      const particles = createVortexParticles({ simulation });
      const { geometry, material } = particles.points;
      const dispose = vi.spyOn(geometry, 'dispose');
      for (const intensity of [1, 0.75, 0.3, 0.85, 1]) {
        particles.update(2, intensity);
        expect(material.uniforms.uOpacity?.value).toBeCloseTo(PARTICLE_LOOK.OPACITY * intensity);
        expect(particles.points.geometry).toBe(geometry);
      }
      expect(dispose).not.toHaveBeenCalled();
      particles.dispose();
      expect(dispose).toHaveBeenCalledOnce();
    },
  );
});
