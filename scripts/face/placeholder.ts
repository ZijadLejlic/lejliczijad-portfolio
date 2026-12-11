// Placeholder head for the hero (P1.FACE.02, tech.md §7.4): a procedural, generic head and
// shoulders as a face.bin point cloud, so the hero, the loader and the shaders can be built before
// the real scan is approved (P1.FACE.11). It is nobody's likeness and has no source material, so
// there is no licence to track. `site.facePlaceholder` stays true while this file is the face.bin.
//
// Same contract as scripts/face/sample.ts: head height 1.0, x and y centred on the nose tip, +Y up,
// the face looks towards +Z, depth centred on the middle of the head; tiers are prefixes of one
// randomly ordered list (35k / 20k / 10k), spatially ordered inside each tier for Brotli.
//
// The head is a star-shaped surface: a unit direction from the skull centre picks a radius from an
// ellipsoid, a jaw taper and Gaussian features (brow, eye sockets, nose, cheeks, lips, chin), so
// sampling is "pick a direction, evaluate". Candidates are accepted by a density weight, which
// puts more points on the eyes, nose and mouth the way the scan sampler does.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { encodeFaceBin, type FacePoints } from '../../src/fx/face/format.ts';
import {
  DEFAULT_OUTPUT,
  FACE_TIER_POINTS,
  MAX_BROTLI_BYTES,
  MAX_FILE_BYTES,
  brotliSize,
  seededRandom,
  spatialOrderWithinTiers,
} from './sample.ts';
import { REPO_ROOT, flagValue } from './prepare.ts';

type Vec3 = [number, number, number];

/** Centre of the skull ellipsoid; the nose tip is the origin. */
const SKULL_CENTER: Vec3 = [0, 0.18, 0];
const SKULL_RADII: Vec3 = [0.3, 0.5, 0.36];
const CHIN_Y = -0.32;
const NECK_TOP_Y = CHIN_Y + 0.04;
const NECK_BOTTOM_Y = -0.56;
const SHOULDER_Y = -0.8;
/** Share of points per part; the rest of the head budget goes to the face itself. */
const PART_SHARE = { ears: 0.03, neck: 0.1, shoulders: 0.07 } as const;
/** Candidate directions are kept with probability weight / MAX_WEIGHT (weight in [1, MAX_WEIGHT]). */
const MAX_WEIGHT = 4;
/** Surface normals pointing further away than this from +Z are never seen by the camera. */
const BACK_CUTOFF_Z = -0.35;

const LUMA = {
  skin: 0.78,
  hair: 0.34,
  shadow: 0.22,
  lips: 0.5,
  neck: 0.62,
  clothes: 0.42,
} as const;

/** One Gaussian bump or dent on the front of the face (along +Z). */
interface Feature {
  x: number;
  y: number;
  sx: number;
  sy: number;
  /** Displacement in model units; negative digs in. */
  depth: number;
  /** Extra sampling density around the feature, 0 = none. */
  density: number;
  /** Mirrored to -x as well. */
  mirror?: boolean;
  /** How dark the skin is under this feature, 0–1. */
  shade?: number;
}

const FEATURES: readonly Feature[] = [
  // Nose: bridge, tip and the two wings.
  { x: 0, y: 0.1, sx: 0.034, sy: 0.1, depth: 0.075, density: 1.2 },
  { x: 0, y: 0.005, sx: 0.048, sy: 0.04, depth: 0.05, density: 2.2 },
  { x: 0.052, y: -0.02, sx: 0.03, sy: 0.026, depth: 0.026, density: 1.2, mirror: true },
  // Brow ridge, eye sockets, cheekbones.
  { x: 0.1, y: 0.27, sx: 0.085, sy: 0.022, depth: 0.03, density: 1.5, mirror: true, shade: 0.7 },
  { x: 0.105, y: 0.2, sx: 0.05, sy: 0.03, depth: -0.04, density: 1.8, mirror: true, shade: 0.9 },
  { x: 0.17, y: 0.06, sx: 0.07, sy: 0.06, depth: 0.026, density: 0, mirror: true },
  // Mouth: upper lip, lower lip, the line between them, philtrum dent, chin.
  { x: 0, y: -0.095, sx: 0.07, sy: 0.02, depth: 0.034, density: 1.6, shade: 0.5 },
  { x: 0, y: -0.15, sx: 0.06, sy: 0.022, depth: 0.03, density: 1.4, shade: 0.5 },
  { x: 0, y: -0.122, sx: 0.07, sy: 0.007, depth: -0.014, density: 1.4, shade: 1 },
  { x: 0, y: -0.285, sx: 0.065, sy: 0.04, depth: 0.03, density: 0.4 },
];

/** Height of the hairline on the front of the head, in model units. */
const HAIRLINE_Y = 0.43;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function gaussian(dx: number, dy: number, sx: number, sy: number): number {
  return Math.exp(-0.5 * ((dx / sx) ** 2 + (dy / sy) ** 2));
}

/** Summed bump depth, density bonus and shade at a point of the face's front. */
function featureField(x: number, y: number): { depth: number; density: number; shade: number } {
  let depth = 0;
  let density = 0;
  let shade = 0;
  for (const f of FEATURES) {
    const centres = f.mirror ? [f.x, -f.x] : [f.x];
    for (const cx of centres) {
      const g = gaussian(x - cx, y - f.y, f.sx, f.sy);
      depth += f.depth * g;
      density += f.density * g;
      shade = Math.max(shade, (f.shade ?? 0) * g);
    }
  }
  return { depth, density, shade };
}

function norm(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Uniform random unit vector. */
function randomDirection(random: () => number): Vec3 {
  const z = random() * 2 - 1;
  const a = random() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), r * Math.sin(a), z];
}

interface Sample {
  position: Vec3;
  luma: number;
  /** Unit surface normal, outwards (P1.FACE.14). */
  normal: Vec3;
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** Step between neighbouring directions for the finite-difference normal of the head surface. */
const NORMAL_STEP = 1e-3;

/**
 * Normal of the head surface at `dir`, from two neighbouring surface points, so the bumps of the
 * features tilt it. Falls back to `fallback` where a neighbour is unseen (at the back cut-off).
 */
function headNormal(dir: Vec3, at: Vec3, fallback: Vec3): Vec3 {
  // Two tangents of the direction sphere; any vector not parallel to dir works as a seed.
  const seed: Vec3 = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const t1 = norm(cross(dir, seed));
  const t2 = cross(dir, t1);
  const step = (t: Vec3): Vec3 =>
    norm([dir[0] + t[0] * NORMAL_STEP, dir[1] + t[1] * NORMAL_STEP, dir[2] + t[2] * NORMAL_STEP]);
  const a = headPoint(step(t1), false);
  const b = headPoint(step(t2), false);
  if (!a || !b) return fallback;
  const n = norm(cross(sub(a.position, at), sub(b.position, at)));
  // Outwards: away from the skull centre.
  const out = sub(at, SKULL_CENTER);
  return n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
}

/** A point on the head surface for a direction from the skull centre, or null if it is unseen. */
export function headPoint(dir: Vec3, withNormal = true): (Sample & { weight: number }) | null {
  const [dx, dy, dz] = dir;
  const [rx, ry, rz] = SKULL_RADII;
  // A superellipsoid: round on top, squarer towards the jaw so the chin is not a point.
  const p = 2 + 1.1 * smoothstep(0, 0.7, -dy);
  const radius =
    (Math.abs(dx / rx) ** p + Math.abs(dy / ry) ** p + Math.abs(dz / rz) ** p) ** (-1 / p);
  let x = dx * radius;
  const y = dy * radius;
  let z = dz * radius;
  const normal = norm([x / rx ** 2, y / ry ** 2, z / rz ** 2]);
  if (normal[2] < BACK_CUTOFF_Z) return null;

  const worldY = y + SKULL_CENTER[1];
  // Jaw: narrower and a touch flatter towards the chin.
  const jaw = smoothstep(0.1, 0.5, (SKULL_CENTER[1] - worldY) / ry / 0.9);
  x *= 1 - 0.2 * jaw;
  z *= 1 - 0.06 * jaw;

  let weight = 1;
  let luma: number = LUMA.skin;
  const front = smoothstep(0.05, 0.4, normal[2]);
  if (front > 0) {
    const field = featureField(x, worldY);
    z += field.depth * front;
    weight += field.density * front;
    luma = LUMA.skin * (1 - 0.7 * field.shade * front);
    if (field.shade > 0.4 && Math.abs(worldY + 0.12) < 0.05) luma = LUMA.lips;
  }
  // Hair covers the crown and the sides above the ear line; the hairline is soft and noisy.
  const hair = smoothstep(HAIRLINE_Y - 0.06, HAIRLINE_Y + 0.04, worldY + 0.12 * (1 - normal[2]));
  luma = luma * (1 - hair) + LUMA.hair * hair;
  // Soft key light from above and to the left of the camera gives the head some volume.
  const light = Math.max(0, normal[0] * -0.35 + normal[1] * 0.5 + normal[2] * 0.8);
  luma *= 0.62 + 0.38 * light;

  const position: Vec3 = [x, worldY, z];
  return {
    position,
    luma,
    weight,
    normal: withNormal ? headNormal(dir, position, normal) : normal,
  };
}

function earPoint(random: () => number): Sample {
  const side = random() < 0.5 ? -1 : 1;
  const dir = randomDirection(random);
  // Outer half only: the camera never sees the inside of the ear.
  const d: Vec3 = [Math.abs(dir[0]) * side, dir[1], dir[2]];
  const radii: Vec3 = [0.022, 0.075, 0.045];
  return {
    position: [side * 0.292 + d[0] * radii[0], 0.14 + d[1] * radii[1], -0.03 + d[2] * radii[2]],
    luma: LUMA.skin * 0.7,
    normal: norm([d[0] / radii[0], d[1] / radii[1], d[2] / radii[2]]),
  };
}

/** Neck and shoulders: an elliptical lathe, narrow at the neck and flaring into the trapezius. */
function bodyPoint(random: () => number, shoulders: boolean): Sample {
  const t = random();
  const angle = random() * Math.PI * 2;
  let y: number;
  let rx: number;
  let rz: number;
  let luma: number;
  if (shoulders) {
    y = NECK_BOTTOM_Y + (SHOULDER_Y - NECK_BOTTOM_Y) * t;
    const flare = smoothstep(0, 1, t) ** 1.4;
    rx = 0.16 + 0.34 * flare;
    rz = 0.14 + 0.09 * flare;
    luma = LUMA.clothes;
  } else {
    y = NECK_TOP_Y + (NECK_BOTTOM_Y - NECK_TOP_Y) * t;
    rx = 0.15;
    rz = 0.14;
    luma = LUMA.neck;
  }
  const x = Math.cos(angle) * rx;
  const z = Math.sin(angle) * rz - 0.05;
  // The back half of the neck is never visible, and the front half is lit, the sides are not.
  if (z < -0.05 - rz * 0.35) return bodyPoint(random, shoulders);
  const front = Math.max(0, Math.sin(angle));
  return {
    position: [x, y, z],
    luma: luma * (0.6 + 0.4 * front),
    // The lathe's own normal; the shoulders' flare tilts it a little, which is not worth modelling.
    normal: norm([Math.cos(angle) / rx, 0, Math.sin(angle) / rz]),
  };
}

export interface PlaceholderOptions {
  seed?: number;
  tiers?: FacePoints['tiers'];
}

/** Builds the placeholder point cloud; same seed, same cloud. */
export function buildPlaceholderHead(options: PlaceholderOptions = {}): FacePoints {
  const tiers = options.tiers ?? FACE_TIER_POINTS;
  const count = tiers.high;
  const random = seededRandom(options.seed ?? 1);
  const samples: Sample[] = [];

  const earCount = Math.round(count * PART_SHARE.ears);
  const neckCount = Math.round(count * PART_SHARE.neck);
  const shoulderCount = Math.round(count * PART_SHARE.shoulders);
  const headCount = count - earCount - neckCount - shoulderCount;

  while (samples.length < headCount) {
    const candidate = headPoint(randomDirection(random));
    if (candidate && random() * MAX_WEIGHT < candidate.weight) samples.push(candidate);
  }
  for (let i = 0; i < earCount; i += 1) samples.push(earPoint(random));
  for (let i = 0; i < neckCount; i += 1) samples.push(bodyPoint(random, false));
  for (let i = 0; i < shoulderCount; i += 1) samples.push(bodyPoint(random, true));

  // Fisher–Yates, so every tier (a prefix) is an unbiased sample of the whole head.
  for (let i = samples.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = samples[i];
    const b = samples[j];
    if (a && b) {
      samples[i] = b;
      samples[j] = a;
    }
  }

  const positions = new Float32Array(count * 3);
  const luminance = new Uint8Array(count);
  const normals = new Float32Array(count * 3);
  samples.forEach((s, i) => {
    positions.set(s.position, i * 3);
    luminance[i] = Math.round(Math.min(1, Math.max(0, s.luma)) * 255);
    normals.set(s.normal, i * 3);
  });
  return spatialOrderWithinTiers({ positions, luminance, normals, tiers });
}

function main(argv: readonly string[]): number {
  const output = resolve(REPO_ROOT, flagValue(argv, '--output') ?? DEFAULT_OUTPUT);
  const seed = Number(flagValue(argv, '--seed') ?? 1);
  if (!Number.isInteger(seed)) {
    console.error('face:placeholder: --seed must be an integer.');
    return 1;
  }
  const bytes = encodeFaceBin(buildPlaceholderHead({ seed }));
  const brotli = brotliSize(bytes);
  if (bytes.byteLength > MAX_FILE_BYTES || brotli > MAX_BROTLI_BYTES) {
    console.error(`face:placeholder: ${bytes.byteLength} B (Brotli ${brotli} B) is over budget.`);
    return 1;
  }
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, bytes);
  console.log(
    `face:placeholder: wrote ${relative(REPO_ROOT, output)} (${bytes.byteLength} B, Brotli ${brotli} B)`,
  );
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2).filter((arg) => arg !== '--'));
}
