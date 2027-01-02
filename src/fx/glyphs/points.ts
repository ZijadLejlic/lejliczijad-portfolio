// Draws the particle glyphs (P1.FX.20, tech.md §7.4): the points of a GlyphCloud as soft dots in
// the vortex's colours (white and grey, ~3 % accent blue), with a slow shimmer. While uForm < 1
// every point flies in from a random spot in the vortex disk, left to right across the text, the
// same flight as the head's intro (P1.FACE.06). Positions go to the GPU once; per frame only a few
// uniforms change.

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Euler,
  Matrix4,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';

import fragmentShader from '../shaders/glyph-points.frag.glsl?raw';
import vertexShader from '../shaders/glyph-points.vert.glsl?raw';
import { PARTICLE_COLORS, PARTICLE_LOOK, hexToRgb } from '../vortex/particles';
import type { GlyphCloud } from './sample';

/** Look and intro of the glyph points. The shader reads the same values as uniforms. */
export const GLYPH_LOOK = {
  /** Dot size as a share of the mean spacing between points on screen. */
  SPACING_SIZE: 1.1,
  /** Dot size limits in CSS px, so a small phone box stays readable and a wide screen stays dust. */
  MIN_POINT_PX: 1.25,
  MAX_POINT_PX: 3.5,
  /** Peak alpha of one dot; additive blending builds the strokes where dots overlap. */
  OPACITY: 0.8,
  /** Share of dots in grey instead of white (by hash), so the strokes read as dust, not a fill. */
  GREY_SHARE: 0.45,
  /** Share of accent blue dots, as in the vortex (prd.md §6.1), and how much they stand out. */
  ACCENT_RATIO: PARTICLE_LOOK.ACCENT_RATIO,
  ACCENT_SCALE: PARTICLE_LOOK.ACCENT_SCALE,
  ACCENT_BOOST: PARTICLE_LOOK.ACCENT_BOOST,
  /** Shimmer: base speed in Hz (each dot 0.6–1.4 ×, far below 3 flashes a second) and amplitudes. */
  SHIMMER_SPEED: 0.35,
  SHIMMER_ALPHA: 0.35,
  SHIMMER_SIZE: 0.12,
  /** Seconds from the first frame on screen until the last dot lands (prd.md: like the head). */
  INTRO_DURATION_S: 2.2,
  /** Share of the intro over which start times spread (left to right); each dot flies the rest. */
  INTRO_STAGGER: 0.5,
  /** Share of a start time that is random instead of set by the dot's x. */
  INTRO_JITTER: 0.2,
  /** Radians the start spots turn in the disk over the intro, and the arc towards the camera. */
  INTRO_SPIN: 1.2,
  INTRO_ARC: 0.25,
  /** Alpha and size of a dot at take-off, like a vortex grain, and the fade-in of the first dots. */
  INTRO_FLIGHT_ALPHA: 0.15,
  INTRO_FLIGHT_SIZE: 0.45,
  INTRO_FADE_IN: 0.15,
} as const;

/**
 * The disk every flight starts in, in the middle of the screen (world units, radians): the one the
 * vortex was approved with (P1.FX.08).
 */
export const GLYPH_DISK = {
  INNER_RADIUS: 0.35,
  OUTER_RADIUS: 2.6,
  THICKNESS: 0.14,
  TILT_X: 0.32,
  TURN_Z: -0.42,
} as const;

/** Disk → world. */
export function glyphDiskMatrix(): Matrix4 {
  return new Matrix4().makeRotationFromEuler(new Euler(GLYPH_DISK.TILT_X, 0, GLYPH_DISK.TURN_Z));
}

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/**
 * A dot's own intro progress (0..1, not eased) at intro progress `form`. `left` is 0 at the left
 * edge of the text and 1 at its right edge; `random` is the dot's hash (0..1). Mirrors
 * glyphPointForm() in glyph-points.vert.glsl.
 */
export function glyphPointForm(form: number, left: number, random: number): number {
  const { INTRO_STAGGER, INTRO_JITTER } = GLYPH_LOOK;
  const delay =
    (clamp01(left) * (1 - INTRO_JITTER) + clamp01(random) * INTRO_JITTER) * INTRO_STAGGER;
  return clamp01((form - delay) / (1 - INTRO_STAGGER));
}

/**
 * Dot size in CSS px for `count` dots spread over `inkAreaPx` CSS px² of ink on screen: about the
 * mean spacing between dots, so the strokes close up on every breakpoint without turning to blobs.
 */
export function glyphPointPx(inkAreaPx: number, count: number): number {
  if (count <= 0 || inkAreaPx <= 0) return GLYPH_LOOK.MIN_POINT_PX;
  const spacing = Math.sqrt(inkAreaPx / count);
  return Math.min(
    Math.max(spacing * GLYPH_LOOK.SPACING_SIZE, GLYPH_LOOK.MIN_POINT_PX),
    GLYPH_LOOK.MAX_POINT_PX,
  );
}

export interface GlyphPoints {
  /** Add this to the scene; the owner places and scales it. */
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  /** Call once per frame before rendering. */
  update: (frame: { pixelRatio: number; time: number }) => void;
  /** Dot size in CSS px (glyphPointPx). */
  setPointPx: (px: number) => void;
  /** Intro progress: 0 = every dot in the disk, 1 = the text is formed. */
  setForm: (form: number) => void;
  /** 0..1, darkens all dots (the page transition fades the text with the content). */
  setDim: (dim: number) => void;
  dispose: () => void;
}

export function createGlyphPoints(cloud: GlyphCloud): GlyphPoints {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(cloud.positions.subarray(0, cloud.count * 3), 3),
  );
  geometry.computeBoundingSphere();

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uPointPx: { value: GLYPH_LOOK.MIN_POINT_PX as number },
    uOpacity: { value: GLYPH_LOOK.OPACITY },
    uDim: { value: 0 },
    uGreyShare: { value: GLYPH_LOOK.GREY_SHARE },
    uAccentRatio: { value: GLYPH_LOOK.ACCENT_RATIO },
    uAccentScale: { value: GLYPH_LOOK.ACCENT_SCALE },
    uAccentBoost: { value: GLYPH_LOOK.ACCENT_BOOST },
    uShimmerSpeed: { value: GLYPH_LOOK.SHIMMER_SPEED },
    uShimmerAlpha: { value: GLYPH_LOOK.SHIMMER_ALPHA },
    uShimmerSize: { value: GLYPH_LOOK.SHIMMER_SIZE },
    // The text spans x from −width/2 to +width/2 in model units (the cloud is centred).
    uLeft: { value: -cloud.width / 2 },
    uRight: { value: cloud.width / 2 },
    uForm: { value: 1 },
    uIntroStagger: { value: GLYPH_LOOK.INTRO_STAGGER },
    uIntroJitter: { value: GLYPH_LOOK.INTRO_JITTER },
    uIntroSpin: { value: GLYPH_LOOK.INTRO_SPIN },
    uIntroArc: { value: GLYPH_LOOK.INTRO_ARC },
    uIntroFlightAlpha: { value: GLYPH_LOOK.INTRO_FLIGHT_ALPHA },
    uIntroFlightSize: { value: GLYPH_LOOK.INTRO_FLIGHT_SIZE },
    uIntroFadeIn: { value: GLYPH_LOOK.INTRO_FADE_IN },
    uDiskMatrix: { value: glyphDiskMatrix() },
    uDiskInner: { value: GLYPH_DISK.INNER_RADIUS },
    uDiskOuter: { value: GLYPH_DISK.OUTER_RADIUS },
    uDiskThickness: { value: GLYPH_DISK.THICKNESS },
    // Vector3, not three's Color: Color converts hex to linear, but this material writes sRGB.
    uColorWhite: { value: new Vector3(...hexToRgb(PARTICLE_COLORS.white)) },
    uColorGrey: { value: new Vector3(...hexToRgb(PARTICLE_COLORS.grey)) },
    uColorAccent: { value: new Vector3(...hexToRgb(PARTICLE_COLORS.accent)) },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);

  return {
    points,
    update({ pixelRatio, time }) {
      uniforms.uPixelRatio.value = pixelRatio;
      uniforms.uTime.value = time;
    },
    setPointPx(px) {
      uniforms.uPointPx.value = px;
    },
    setForm(form) {
      uniforms.uForm.value = clamp01(form);
    },
    setDim(dim) {
      uniforms.uDim.value = clamp01(dim);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      points.removeFromParent();
    },
  };
}
