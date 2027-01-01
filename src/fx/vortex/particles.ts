// Draws the particles of Home and of the page shapes as points (P1.FX.09 look): soft white/grey dots
// with accent blue ones, additive blending. Where each one is comes from the shader alone
// (home-orbit.glsl, page-shapes.glsl), from its identity and the time, so there is no state to keep
// on the GPU or the CPU (P6.REF.28). The geometry only changes with the tier (adaptive quality).

import {
  AdditiveBlending,
  BufferAttribute,
  Vector3,
  BufferGeometry,
  Points,
  ShaderMaterial,
  type IUniform,
} from 'three';

import type { RenderQuality } from '../core/renderer';
import type { StateController } from '../core/state';
import fragmentShader from '../shaders/vortex-points.frag.glsl?raw';
import orbitShader from '../shaders/home-orbit.glsl?raw';
import shapesShader from '../shaders/page-shapes.glsl?raw';
import vertexShader from '../shaders/vortex-points.vert.glsl?raw';
import type { ProjectPictures } from '../pictures/pictures';
import type { createOrbit } from './orbit';

export interface ParticleGrid {
  width: number;
  height: number;
}

/** Particles per tier (tech.md §7.2), as a grid: width × height. */
export const PARTICLE_GRID: Readonly<Record<RenderQuality, Readonly<ParticleGrid>>> = {
  high: { width: 512, height: 256 },
  medium: { width: 256, height: 256 },
  low: { width: 128, height: 128 },
};

/** Look of a dot (P1.FX.09); the glyphs of the 404 page share the accent values. */
export const PARTICLE_LOOK = {
  /** Peak alpha of one dot; additive blending builds density where particles overlap. */
  OPACITY: 0.6,
  /** Share of accent (blue) particles: ~3 % (prd.md §6.1). */
  ACCENT_RATIO: 0.03,
  /** Accent particles are a little larger and brighter, or additive white drowns them. */
  ACCENT_SCALE: 1.5,
  ACCENT_BOOST: 1.6,
} as const;

/**
 * Particle colours as sRGB hex, the same values as tokens in src/styles/tokens.css (a unit test
 * keeps them in sync): white = --color-text, grey = --color-text-muted, accent = --color-accent.
 */
export const PARTICLE_COLORS = {
  white: '#f4f4f6',
  grey: '#a1a1aa',
  accent: '#4d7cff',
} as const;

/** `#rrggbb` → sRGB components in 0..1, written to the shader as is (no linear conversion). */
export function hexToRgb(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`Expected a #rrggbb colour, got "${hex}".`);
  const channel = (value: string | undefined): number => parseInt(value ?? '0', 16) / 255;
  return [channel(match[1]), channel(match[2]), channel(match[3])];
}

/** Identity of every particle: the centre of its cell in the grid, 0..1, row by row. */
export function particleReferences(size: ParticleGrid): Float32Array {
  const { width, height } = size;
  const references = new Float32Array(width * height * 2);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const o = (y * width + x) * 2;
      references[o] = (x + 0.5) / width;
      references[o + 1] = (y + 0.5) / height;
    }
  }
  return references;
}

/**
 * Brightness of a Home Orbit particle (P1.FX.23). The look is tuned on the high tier; with fewer
 * particles each one is brighter, by the square root of the ratio, so the ring stays visible
 * without single dots burning out.
 */
export function orbitGain({ width, height }: ParticleGrid): number {
  const { high } = PARTICLE_GRID;
  return Math.sqrt((high.width * high.height) / Math.max(width * height, 1));
}

function createGeometry(size: ParticleGrid): BufferGeometry {
  const geometry = new BufferGeometry();
  const count = size.width * size.height;
  // Unused by the shader; three takes the vertex count from it.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('reference', new BufferAttribute(particleReferences(size), 2));
  return geometry;
}

/**
 * The particles have two programs with the same uniforms: Home's sections, and the shapes of the
 * other pages (P5.UP.15). One program with both would take seconds to compile on Direct3D.
 */
export type ParticleProgram = 'home' | 'page';

export interface VortexParticlesOptions {
  quality: RenderQuality;
  orbit?: ReturnType<typeof createOrbit>['uniforms'];
  /** The project pictures the Home Orbit builds (P1.FX.25). */
  pictures?: ProjectPictures['uniforms'];
  /** FX state, for `uDim`. Without one the particles are not dimmed. */
  state?: Pick<StateController, 'writeUniforms'>;
  /**
   * Compiles the program of these points without blocking the page and resolves when it can draw
   * (three's `compileAsync`). Without it a program compiles when it draws for the first time.
   */
  compile?: (points: Points) => Promise<unknown>;
}

export interface VortexParticles {
  /** Add this to the scene. The shader places the particles; the object's own pose does nothing. */
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly count: number;
  /** True once there is a program to draw them with. */
  readonly ready: boolean;
  /**
   * Switches to this program. While it still compiles the answer is false and the other one stays
   * on, which draws something else: the caller then shows nothing.
   */
  use: (program: ParticleProgram) => boolean;
  /** Compiles both programs, so the first visit to another kind of page does not wait for one. */
  prepare: () => void;
  /**
   * Call once per frame before rendering. `time` is the loop's, in seconds; an intensity of 0 draws
   * nothing.
   */
  update: (frame: { pixelRatio: number; time: number; intensity: number }) => void;
  /** Changes the number of particles to this tier's. */
  setQuality: (quality: RenderQuality) => void;
  /**
   * Depth tests the particles against the hero head, whose occluder (P1.FACE.07) then hides the
   * dust that starts behind it (P1.FACE.16).
   */
  setBehindHead: (on: boolean) => void;
  /** The same against a project picture on the canvas (P1.FX.25). */
  setBehindPicture: (on: boolean) => void;
  dispose: () => void;
}

export function createVortexParticles(options: VortexParticlesOptions): VortexParticles {
  const { state } = options;
  const uniforms = {
    ...options.orbit,
    ...options.pictures,
    uPixelRatio: { value: 1 },
    uTime: { value: 0 },
    uDim: { value: 0 },
    uAccentBoost: { value: PARTICLE_LOOK.ACCENT_BOOST },
    uOpacity: { value: PARTICLE_LOOK.OPACITY } as IUniform<number>,
    // Vector3, not three's Color: Color converts hex to linear, but this material writes sRGB.
    uColorWhite: { value: new Vector3(...hexToRgb(PARTICLE_COLORS.white)) },
    uColorGrey: { value: new Vector3(...hexToRgb(PARTICLE_COLORS.grey)) },
    uColorAccent: { value: new Vector3(...hexToRgb(PARTICLE_COLORS.accent)) },
  };
  const createMaterial = (program: ParticleProgram): ShaderMaterial => {
    const material = new ShaderMaterial({
      uniforms,
      defines: program === 'page' ? { PAGE_SHAPE: 1 } : {},
      vertexShader: orbitShader + shapesShader + vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      // Off until something in the scene writes depth: the hero head's occluder (setBehindHead) or
      // a project picture (setBehindPicture).
      depthTest: false,
      blending: AdditiveBlending,
    });
    // three binds `position` to attribute 0 by default; the shader never reads it, and Firefox warns
    // about binding an attribute that does not exist. `reference` is the one every vertex uses.
    material.index0AttributeName = 'reference';
    return material;
  };
  const materials: Readonly<Record<ParticleProgram, ShaderMaterial>> = {
    home: createMaterial('home'),
    page: createMaterial('page'),
  };

  let size = PARTICLE_GRID[options.quality];
  let behindHead = false;
  let behindPicture = false;
  const syncDepthTest = (): void => {
    materials.home.depthTest = materials.page.depthTest = behindHead || behindPicture;
  };
  if (options.orbit) options.orbit.uOrbitGain.value = orbitGain(size);
  const points = new Points(createGeometry(size), materials.home);
  // The shader places the particles, so three's bounding sphere (all zeros) means nothing.
  points.frustumCulled = false;

  const { compile } = options;
  const asked = new Set<ParticleProgram>();
  const compiled = new Set<ParticleProgram>(compile ? [] : ['home', 'page']);
  const ask = (program: ParticleProgram): void => {
    if (!compile || asked.has(program)) return;
    asked.add(program);
    const done = (): void => {
      compiled.add(program);
    };
    // A program that failed is reported by three when it draws; waiting for it would hide that.
    compile(new Points(points.geometry, materials[program])).then(done, done);
  };
  const isCompiled = (): boolean =>
    compiled.has(points.material === materials.home ? 'home' : 'page');

  return {
    points,
    get count() {
      return size.width * size.height;
    },
    get ready() {
      return isCompiled();
    },
    use(program) {
      ask(program);
      if (!compiled.has(program)) return false;
      points.material = materials[program];
      return true;
    },
    prepare() {
      ask('home');
      ask('page');
    },
    update({ pixelRatio, time, intensity }) {
      state?.writeUniforms(uniforms);
      points.visible = isCompiled() && intensity > 0;
      uniforms.uPixelRatio.value = pixelRatio;
      uniforms.uTime.value = time;
      uniforms.uOpacity.value = PARTICLE_LOOK.OPACITY * intensity;
    },
    setQuality(quality) {
      const next = PARTICLE_GRID[quality];
      if (next === size) return;
      size = next;
      points.geometry.dispose();
      points.geometry = createGeometry(size);
      if (options.orbit) options.orbit.uOrbitGain.value = orbitGain(size);
    },
    setBehindHead(on) {
      behindHead = on;
      syncDepthTest();
    },
    setBehindPicture(on) {
      behindPicture = on;
      syncDepthTest();
    },
    dispose() {
      points.geometry.dispose();
      materials.home.dispose();
      materials.page.dispose();
      points.removeFromParent();
    },
  };
}
