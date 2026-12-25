// The stream behind the hero head (P1.FACE.16, tech.md §7.4). Pure, without three.js or the DOM. The
// head is a portrait whose back comes apart: from behind the ears on, points leave the scan and
// drift away to the right as blue dust. How far the coming apart has reached is one number, `gone`:
// 0 = the portrait at rest, 1 = the whole head is dust. The intro (P1.FACE.06) runs it from 1 to 0
// and the scroll dissolve (P1.FACE.09) back from 0 to 1, so both follow the same path and can
// overlap without a jump. The shaders (face-stream.glsl) mirror loosePoint() and read the same
// values as uniforms.

import { easeOutQuad } from './intro';

/** Lengths in model units (head height 1.0; z from -0.49 at the back to 0.49 at the nose). */
export const FACE_STREAM = {
  /** Depth where the head starts to come apart at rest (about the ears)... */
  EDGE_REST: -0.02,
  /** ...and once it is all gone: in front of the nose by SOFT and the ragged part. */
  EDGE_GONE: 1.1,
  /** Depth over which a point goes from fixed to fully loose. */
  SOFT: 0.4,
  /** How ragged the edge is: waves along the height, and a random share per point. */
  WAVE: 0.1,
  JITTER: 0.16,
  /** How far a loose point drifts to the right, and up and down (model units). */
  REACH: 0.7,
  SWAY: 0.18,
  /** Speed of the drift: trips to the end of the stream per second. */
  SPEED: 0.05,
  /** A point this loose has left the head: its part of the depth shell goes with it. */
  LEFT: 0.02,
} as const;

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/** Depth of the edge behind which points are loose. */
export function streamEdge(gone: number): number {
  const { EDGE_REST, EDGE_GONE } = FACE_STREAM;
  return EDGE_REST + (EDGE_GONE - EDGE_REST) * clamp01(gone);
}

/**
 * How loose the point at height `y` and depth `z` is (0 = on the head, 1 = in the stream);
 * `random` is its hash (0..1). Mirrors loosePoint() in face-stream.glsl.
 */
export function loosePoint(y: number, z: number, random: number, gone: number): number {
  const { SOFT, WAVE, JITTER } = FACE_STREAM;
  const depth = z + WAVE * Math.sin(y * 9) + JITTER * (random - 0.5);
  const t = clamp01((streamEdge(gone) - depth) / SOFT);
  return t * t * (3 - 2 * t);
}

/** How much of the head is gone at intro progress `form` (1 = formed) and scroll `dissolve`. */
export function headGone(form: number, dissolve: number): number {
  return 1 - easeOutQuad(form) * (1 - clamp01(dissolve));
}
