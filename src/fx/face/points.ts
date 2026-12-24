// Draws the hero head from face.bin as points (P1.FACE.05, tech.md §7.4): size and brightness by
// the scan's luminance and by depth behind the nose, soft round dots, a slow shimmer.
//
// One vertex per point; positions and luminance go to the GPU once, nothing changes per frame but
// a few uniforms. An invisible depth pre-pass of the same points (the occluder, P1.FACE.07) hides
// the far side of the head, so a turned head shows only the side that faces the viewer. The hover
// scatter (P1.FACE.08) pushes points away from the mouse in the vertex shader; its spring lives in
// scatter.ts. The intro (P1.FACE.06) flies every point in from the vortex disk while uForm < 1;
// its timing lives in intro.ts and face-intro.glsl, which both vertex stages share. The scroll
// dissolve (P1.FACE.09) runs the same flight backwards while uDissolve > 0; its progress lives in
// dissolve.ts. A key light and a rim light, fixed in view space, light the head through the
// normals in face.bin (P1.FACE.14).

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  NoBlending,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';

import occluderFragmentShader from '../shaders/face-occluder.frag.glsl?raw';
import occluderVertexShader from '../shaders/face-occluder.vert.glsl?raw';
import introGlsl from '../shaders/face-intro.glsl?raw';
import fragmentShader from '../shaders/face-points.frag.glsl?raw';
import pointsVertexShader from '../shaders/face-points.vert.glsl?raw';
import { PARTICLE_COLORS, hexToRgb } from '../vortex/particles';
import { VORTEX } from '../vortex/simulation';
import { FACE_DISSOLVE } from './dissolve';
import { FACE_INTRO } from './intro';
import type { LoadedFace } from './loader';

// The intro chunk goes first in both vertex stages, so a point's flight window is the same in the
// visible pass and in the depth shell.
const vertexShader = `${introGlsl}\n${pointsVertexShader}`;
const occluderVertex = `${introGlsl}\n${occluderVertexShader}`;

/**
 * Look of the face points. Sizes are px before DPR at view depth 1; at the dev camera (depth ~6.5)
 * a bright point on the high tier is ~2 CSS px.
 */
export const FACE_LOOK = {
  POINT_SIZE: 15,
  /** Cap, so a head brought close to the camera never turns into blobs. */
  MAX_POINT_SIZE: 5,
  /** Peak alpha of one dot; additive blending builds the skin where points overlap. */
  OPACITY: 0.85,
  /**
   * Size and alpha factor of the darkest points (brows, eyes, lips); the brightest get 1. Tuned on
   * the real scan in P1.FACE.11. Dark points keep most of their size: a sub-pixel point loses alpha
   * with the square of its size, so smaller dark points made the beard read as a hole.
   */
  LUMA_SIZE_MIN: 0.75,
  LUMA_ALPHA_MIN: 0.4,
  /** Luminance percentiles used as black and white levels, so a dull scan still spans 0–1. */
  LUMA_LOW_PERCENTILE: 0.05,
  LUMA_HIGH_PERCENTILE: 0.9,
  /** Model units behind the nose tip where the depth fade ends (about the ears). */
  DEPTH_RANGE: 0.35,
  DEPTH_SIZE_MIN: 0.85,
  DEPTH_ALPHA_MIN: 0.3,
  /** Base shimmer speed in Hz; each point runs at 0.6–1.4 × this, far below 3 flashes a second. */
  SHIMMER_SPEED: 0.35,
  /** Relative alpha and size amplitude of the shimmer, and a position jitter in model units. */
  SHIMMER_ALPHA: 0.35,
  SHIMMER_SIZE: 0.12,
  SHIMMER_JITTER: 0.0015,
  /** Largest size boost for tiers with fewer points, so a phone's 12k head is not see-through. */
  MAX_DENSITY_SCALE: 1.6,
  /**
   * Occluder (P1.FACE.07): splat diameter in model units at the high tier (head height is 1.0),
   * large enough that neighbouring splats close into a shell, and the push away from the camera
   * that keeps the front points in front of their own shell but well inside the neck and the head.
   */
  OCCLUDER_SPLAT: 0.03,
  OCCLUDER_BIAS: 0.05,
  /**
   * How much further back each splat's rim is than its centre, per unit of distance: the shell
   * keeps front points on surfaces turned up to atan(6) ≈ 80° from the viewer (the side of the head
   * at the silhouette), while its deepest point stays well in front of the far side.
   */
  OCCLUDER_SLOPE: 6,
  /**
   * Splats shrink towards the silhouette (P1.FACE.15), so the shell does not stick out past the
   * cheek and hide the ear behind it: the size factor of a splat seen edge-on, and the n·view
   * range over which it grows back to full size.
   */
  OCCLUDER_EDGE_SIZE: 0.12,
  OCCLUDER_EDGE_FACING: [0.05, 0.7] as const,
  /**
   * Hover scatter (P1.FACE.08): each point's push varies by ± this share, so the edge of the hole
   * is ragged dust. Strength and springs are in scatter.ts.
   */
  SCATTER_SPREAD: 0.25,
} as const;

/**
 * Light on the head (P1.FACE.14), in view space (+x right, +y up, +z towards the viewer), so it
 * stays put while the head turns. The key comes from the upper left, the side of the copy; the far
 * side keeps SHADOW of its brightness. The rim lights the silhouette on the right, the shadow side.
 */
export const FACE_LIGHT = {
  /** Towards the key light; normalized before use. */
  DIRECTION: [-0.75, 0.4, 0.5] as const,
  /** 0 = hard terminator, 1 = light wraps round the whole head. */
  WRAP: 0.25,
  /** Brightness factor of the side turned away from the key, and of the side facing it. */
  SHADOW: 0.25,
  GAIN: 1.35,
  /** Rim light's side; normalized before use. */
  RIM_DIRECTION: [0.9, 0.15, -0.2] as const,
  /** Alpha the rim adds at the silhouette, and how thin it is (higher = thinner). */
  RIM_STRENGTH: 0.8,
  RIM_POWER: 3,
} as const;

/** Unit vector of a light direction. */
export function lightDirection(direction: readonly [number, number, number]): Vector3 {
  return new Vector3(...direction).normalize();
}

/** Points the look is tuned for: the high tier (tech.md §7.2). Fewer points get larger dots. */
export const FACE_REFERENCE_POINTS = 35_000;

/** Colours of the face: the vortex's white and grey (tokens --color-text, --color-text-muted). */
export const FACE_COLORS = {
  white: PARTICLE_COLORS.white,
  grey: PARTICLE_COLORS.grey,
} as const;

/**
 * Size factor for a head drawn with `count` points: fewer points cover the same area, so each dot
 * grows with the square root of the lost density, up to MAX_DENSITY_SCALE.
 */
export function faceDensityScale(count: number): number {
  if (count <= 0) return 1;
  const scale = Math.sqrt(FACE_REFERENCE_POINTS / count);
  return Math.min(Math.max(scale, 1), FACE_LOOK.MAX_DENSITY_SCALE);
}

/**
 * Black and white levels (0..1) from the luminance histogram: the given percentiles, so a few
 * stray highlights or shadows do not flatten the rest. Falls back to 0..1 for a flat input.
 */
export function luminanceLevels(
  luminance: Uint8Array,
  low: number = FACE_LOOK.LUMA_LOW_PERCENTILE,
  high: number = FACE_LOOK.LUMA_HIGH_PERCENTILE,
): { low: number; high: number } {
  if (luminance.length === 0) return { low: 0, high: 1 };
  const histogram = new Uint32Array(256);
  for (const value of luminance) histogram[value] = (histogram[value] ?? 0) + 1;
  const at = (share: number): number => {
    const target = share * (luminance.length - 1);
    let seen = 0;
    for (let value = 0; value < 256; value += 1) {
      seen += histogram[value] ?? 0;
      if (seen > target) return value;
    }
    return 255;
  };
  const lo = at(low);
  const hi = at(high);
  if (hi <= lo) return { low: 0, high: 1 };
  return { low: lo / 255, high: hi / 255 };
}

/**
 * Splat size factor for the occluder: fewer points leave wider gaps, so each splat grows with the
 * square root of the lost density (no cap: a shell with holes lets the far side show through).
 */
export function occluderDensityScale(count: number): number {
  if (count <= 0) return 1;
  return Math.max(Math.sqrt(FACE_REFERENCE_POINTS / count), 1);
}

/**
 * Splat size factor for a surface at n·view = `facing` (1 = towards the camera, 0 = edge-on). The
 * same curve as in face-occluder.vert.glsl, for tests.
 */
export function occluderEdgeScale(facing: number): number {
  const [low, high] = FACE_LOOK.OCCLUDER_EDGE_FACING;
  const t = Math.min(Math.max((facing - low) / (high - low), 0), 1);
  const share = t * t * (3 - 2 * t);
  return FACE_LOOK.OCCLUDER_EDGE_SIZE + (1 - FACE_LOOK.OCCLUDER_EDGE_SIZE) * share;
}

export interface FacePointsOptions {
  face: Pick<LoadedFace, 'positions' | 'luminance' | 'normals' | 'count'>;
}

export interface FacePoints {
  /** Add this to the scene; the owner places, scales and turns it. The occluder is its child. */
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  /**
   * Call once per frame before rendering. `time` in seconds (the render loop's time), the viewport
   * in CSS px.
   */
  update: (frame: FacePointsFrame) => void;
  /** The hover scatter field (P1.FACE.08); `amount` 0 turns it off. */
  setScatter: (scatter: FaceScatterUniforms) => void;
  /** Dim and bottom fade for the current placement (P1.FACE.10). */
  setPlacementLook: (look: FacePlacementLook) => void;
  /** Intro progress and the head's height range in model y (P1.FACE.06); form 1 = formed. */
  setIntro: (intro: FaceIntroUniforms) => void;
  /** Scroll dissolve progress (P1.FACE.09): 0 = whole head, 1 = every point back in the vortex. */
  setDissolve: (dissolve: number) => void;
  /** Where the vortex disk is (its world matrix), the start of every flight in the intro. */
  setVortexFrame: (matrix: Matrix4) => void;
  dispose: () => void;
}

export interface FacePointsFrame {
  pixelRatio: number;
  time: number;
  viewportWidth: number;
  viewportHeight: number;
}

/** The scatter field in CSS px of the viewport (y down); `lift` in model units. */
export interface FaceScatterUniforms {
  x: number;
  y: number;
  amount: number;
  radius: number;
  push: number;
  lift: number;
}

/** Intro progress (0..1) and the model y range the stagger runs over, top first. */
export interface FaceIntroUniforms {
  form: number;
  top: number;
  bottom: number;
}

/**
 * How the head looks where it is placed: `dim` (0..1) darkens it all, and between the model y
 * values `fadeLow` and `fadeHigh` it fades out towards the bottom (gone below `fadeLow`).
 * `fadeLow >= fadeHigh` means no fade.
 */
export interface FacePlacementLook {
  dim: number;
  fadeLow: number;
  fadeHigh: number;
}

export function createFacePoints(options: FacePointsOptions): FacePoints {
  const { face } = options;
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(face.positions.subarray(0, face.count * 3), 3),
  );
  // Normalized u8: the shader reads 0..1 without a float copy of the data.
  geometry.setAttribute(
    'luminance',
    new BufferAttribute(face.luminance.subarray(0, face.count), 1, true),
  );
  geometry.setAttribute('normal', new BufferAttribute(face.normals.subarray(0, face.count * 3), 3));
  geometry.computeBoundingSphere();

  const levels = luminanceLevels(face.luminance.subarray(0, face.count));
  // Shared by both materials (the same objects), so one write moves the points and the shell.
  const introUniforms = {
    uForm: { value: 1 },
    uIntroStagger: { value: FACE_INTRO.STAGGER },
    uIntroJitter: { value: FACE_INTRO.JITTER },
    uIntroTop: { value: 1 },
    uIntroBottom: { value: 0 },
    // Scroll dissolve (P1.FACE.09): whole until the owner scrolls the hero away.
    uDissolve: { value: 0 },
    uDissolveStagger: { value: FACE_DISSOLVE.STAGGER },
    uDissolveJitter: { value: FACE_DISSOLVE.JITTER },
  };
  const uniforms = {
    uTime: { value: 0 },
    uPointSize: { value: FACE_LOOK.POINT_SIZE },
    uMaxPointSize: { value: FACE_LOOK.MAX_POINT_SIZE },
    uPixelRatio: { value: 1 },
    uDensityScale: { value: faceDensityScale(face.count) },
    uLumaLow: { value: levels.low },
    uLumaHigh: { value: levels.high },
    uLumaSizeMin: { value: FACE_LOOK.LUMA_SIZE_MIN },
    uLumaAlphaMin: { value: FACE_LOOK.LUMA_ALPHA_MIN },
    uDepthRange: { value: FACE_LOOK.DEPTH_RANGE },
    uDepthSizeMin: { value: FACE_LOOK.DEPTH_SIZE_MIN },
    uDepthAlphaMin: { value: FACE_LOOK.DEPTH_ALPHA_MIN },
    uShimmerSpeed: { value: FACE_LOOK.SHIMMER_SPEED },
    uShimmerAlpha: { value: FACE_LOOK.SHIMMER_ALPHA },
    uShimmerSize: { value: FACE_LOOK.SHIMMER_SIZE },
    uShimmerJitter: { value: FACE_LOOK.SHIMMER_JITTER },
    uOpacity: { value: FACE_LOOK.OPACITY },
    // Placement look (P1.FACE.10): no dim and no fade until the owner sets them.
    uDim: { value: 0 },
    uFadeLow: { value: 0 },
    uFadeHigh: { value: 0 },
    // Hover scatter (P1.FACE.08): off until the owner sets a field.
    uViewport: { value: new Vector2(1, 1) },
    uScatterCenter: { value: new Vector2(0, 0) },
    uScatterAmount: { value: 0 },
    uScatterRadius: { value: 0 },
    uScatterPush: { value: 0 },
    uScatterLift: { value: 0 },
    uScatterSpread: { value: FACE_LOOK.SCATTER_SPREAD },
    // Intro (P1.FACE.06): formed until the owner starts one.
    ...introUniforms,
    uVortexMatrix: { value: new Matrix4() },
    uDiskInner: { value: VORTEX.INNER_RADIUS },
    uDiskOuter: { value: VORTEX.OUTER_RADIUS },
    uDiskThickness: { value: VORTEX.THICKNESS },
    uIntroSpin: { value: FACE_INTRO.SPIN },
    uIntroArc: { value: FACE_INTRO.ARC },
    uIntroFlightAlpha: { value: FACE_INTRO.FLIGHT_ALPHA },
    uIntroFlightSize: { value: FACE_INTRO.FLIGHT_SIZE },
    uIntroFadeIn: { value: FACE_INTRO.FADE_IN },
    uDissolveSpin: { value: FACE_DISSOLVE.SPIN },
    uDissolveFadeOut: { value: FACE_DISSOLVE.FADE_OUT },
    // Light (P1.FACE.14).
    uLightDir: { value: lightDirection(FACE_LIGHT.DIRECTION) },
    uLightWrap: { value: FACE_LIGHT.WRAP },
    uShadow: { value: FACE_LIGHT.SHADOW },
    uLightGain: { value: FACE_LIGHT.GAIN },
    uRimDir: { value: lightDirection(FACE_LIGHT.RIM_DIRECTION) },
    uRimStrength: { value: FACE_LIGHT.RIM_STRENGTH },
    uRimPower: { value: FACE_LIGHT.RIM_POWER },
    // Vector3, not three's Color: Color converts hex to linear, but this material writes sRGB.
    uColorWhite: { value: new Vector3(...hexToRgb(FACE_COLORS.white)) },
    uColorGrey: { value: new Vector3(...hexToRgb(FACE_COLORS.grey)) },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    // Tested against the occluder's shell; nothing else on the canvas writes depth.
    depthTest: true,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);

  // The occluder: opaque, so three draws it before every transparent object (the vortex and these
  // points), and a child of the points, so it shares their place, scale, turn and visibility.
  const occluderUniforms = {
    ...introUniforms,
    uSplatSize: { value: FACE_LOOK.OCCLUDER_SPLAT * occluderDensityScale(face.count) },
    uDepthBias: { value: FACE_LOOK.OCCLUDER_BIAS },
    uSlope: { value: FACE_LOOK.OCCLUDER_SLOPE },
    uEdgeSize: { value: FACE_LOOK.OCCLUDER_EDGE_SIZE },
    uEdgeFacing: { value: new Vector2(...FACE_LOOK.OCCLUDER_EDGE_FACING) },
    uViewportHeight: { value: 1 },
  };
  const occluderMaterial = new ShaderMaterial({
    uniforms: occluderUniforms,
    vertexShader: occluderVertex,
    fragmentShader: occluderFragmentShader,
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    blending: NoBlending,
  });
  const occluder = new Points(geometry, occluderMaterial);
  points.add(occluder);

  return {
    points,
    update({ pixelRatio, time, viewportWidth, viewportHeight }) {
      uniforms.uPixelRatio.value = pixelRatio;
      uniforms.uTime.value = time;
      uniforms.uViewport.value.set(viewportWidth, viewportHeight);
      occluderUniforms.uViewportHeight.value = viewportHeight * pixelRatio;
    },
    setScatter({ x, y, amount, radius, push, lift }) {
      uniforms.uScatterCenter.value.set(x, y);
      uniforms.uScatterAmount.value = amount;
      uniforms.uScatterRadius.value = radius;
      uniforms.uScatterPush.value = push;
      uniforms.uScatterLift.value = lift;
    },
    setPlacementLook({ dim, fadeLow, fadeHigh }) {
      uniforms.uDim.value = Math.min(Math.max(dim, 0), 1);
      uniforms.uFadeLow.value = fadeLow;
      uniforms.uFadeHigh.value = fadeHigh;
    },
    setIntro({ form, top, bottom }) {
      introUniforms.uForm.value = Math.min(Math.max(form, 0), 1);
      introUniforms.uIntroTop.value = top;
      introUniforms.uIntroBottom.value = bottom;
    },
    setDissolve(dissolve) {
      introUniforms.uDissolve.value = Math.min(Math.max(dissolve, 0), 1);
    },
    setVortexFrame(matrix) {
      uniforms.uVortexMatrix.value.copy(matrix);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      occluderMaterial.dispose();
      points.removeFromParent();
    },
  };
}
