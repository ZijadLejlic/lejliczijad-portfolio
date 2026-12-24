// Face point cloud sampler (P1.FACE.03, tech.md §7.4). Reads face.clean.glb from face:prepare,
// samples points on its surface with three's MeshSurfaceSampler and writes src/assets/fx/face.bin
// (format in src/fx/face/format.ts).
//
// Usage: pnpm face:sample [-- --input <glb> --output <bin> --seed 1]
//   Defaults: --input content/intake/_raw/face.clean.glb, --output src/assets/fx/face.bin.
//   Blender (same lookup as face:prepare) decodes the texture: scripts/face/texture.py.
// Exit codes: 0 = written, 1 = Blender missing, bad paths, or sampling failed.
//
// Density: weight per vertex = floor + darkness + curvature (SAMPLE_WEIGHTS), boosted on front-facing
// surface and thinned on the neck and behind the ears (REGION_WEIGHTS, P1.FACE.16). Darkness
// (inverse texture luminance) puts more points on brows, eyes and lips; curvature on the nose, lips,
// eye sockets and ears. Surface the camera never sees (the head only
// turns ±25° yaw, ±12° pitch, P1.FACE.07) is dropped before sampling. Points are drawn in random
// order from one seeded generator, so every prefix is an unbiased sample: the lower tiers are
// simply the first N points of the same file. Inside each tier slice (not across them) points are
// then put in spatial (Morton) order, which keeps every tier the same set but lets face.bin compress.
//
// The texture is biometric data (docs/face-scan-guide.md §10): its luminance map is written next to
// the input (inside content/intake/) and deleted when the script ends. face.bin holds only
// positions and one luminance byte per point, which is what the site shows anyway.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants as zlib } from 'node:zlib';

import { BufferAttribute, BufferGeometry, Mesh, Vector2, Vector3 } from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

import { encodeFaceBin, type FacePoints, type FaceTier } from '../../src/fx/face/format.ts';
import { readGlbMesh, type GlbMesh } from './glb.ts';
import { findBlender, flagValue, REPO_ROOT } from './prepare.ts';

// @types/three 0.187 is missing setRandomGenerator(), which three 0.187 ships (MeshSurfaceSampler.js).
declare module 'three/addons/math/MeshSurfaceSampler.js' {
  interface MeshSurfaceSampler {
    setRandomGenerator(randomFunction: () => number): this;
  }
}

export const DEFAULT_INPUT = 'content/intake/_raw/face.clean.glb';
export const DEFAULT_OUTPUT = 'src/assets/fx/face.bin';
const SCRIPT = join(REPO_ROOT, 'scripts/face/texture.py');

/** Points per tier (tech.md §7.2). The file holds `high`; the others are its prefixes. */
export const FACE_TIER_POINTS: Record<FaceTier, number> = {
  high: 35_000,
  medium: 20_000,
  low: 10_000,
};

/** Budgets from prd.md P1.FACE.03 (raw) and tech.md §14 (Brotli), checked after writing. */
export const MAX_FILE_BYTES = 300 * 1024;
export const MAX_BROTLI_BYTES = 200 * 1024;

/** Size after Brotli at the highest quality (what Cloudflare serves for a static asset, roughly). */
export function brotliSize(bytes: Uint8Array): number {
  return brotliCompressSync(bytes, { params: { [zlib.BROTLI_PARAM_QUALITY]: 11 } }).byteLength;
}

export const SAMPLE_WEIGHTS = {
  /** Every visible surface keeps some points, so smooth bright skin is not left empty. */
  floor: 0.3,
  // Curvature leads since P1.FACE.11 (variant B, Zijad's pick): on the scan, darkness-led density
  // spread the points evenly and the nose and brows were hard to read. The floor doubled with the
  // portrait (P1.FACE.16): the lit cheek and forehead must read as skin, not as a gap.
  darkness: 0.12,
  curvature: 0.8,
  /** Extra weight for surface facing a camera direction (best n·view = 1 → ×(1 + front)). */
  front: 0.5,
  /** Luminance percentile treated as "bright skin" (darkness 0) and as "fully dark" (darkness 1). */
  brightPercentile: 0.9,
  darkPercentile: 0.05,
  /** Curvature percentile that maps to 1; noisy spikes above it are clamped. */
  curvaturePercentile: 0.95,
} as const;

/**
 * Where the points go (P1.FACE.16): the portrait shows the face large and lit, while behind the ears
 * the head is dust and the neck fades out in the shadow. So the face gets most of the points. The
 * neck and shoulders keep a few, because the Lab page shows the whole scan. Model units: the head's height is 1.0, the nose is at the
 * origin in x and y, and z grows from the back of the head (about -0.45) to the nose (0.49).
 */
export const REGION_WEIGHTS = {
  /** Below the chin: the weight falls from 1 at the upper height to `neck` at the lower one. */
  neckFade: [-0.44, -0.26],
  neck: 0.12,
  /** Behind the ears: the weight falls from 1 at the nearer depth to `back` at the farther one. */
  backFade: [-0.12, 0.1],
  back: 0.45,
} as const;

function smoothstep(low: number, high: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

/** Weight factor (0..1) of the surface at height `y` and depth `z` (model units). */
export function regionWeight(y: number, z: number): number {
  const { neckFade, neck, backFade, back } = REGION_WEIGHTS;
  const face = smoothstep(neckFade[0], neckFade[1], y);
  const front = smoothstep(backFade[0], backFade[1], z);
  return (neck + (1 - neck) * face) * (back + (1 - back) * front);
}

/**
 * Normal smoothing (P1.FACE.14): passes of neighbour averaging over the welded mesh before the
 * normals are sampled. The scan's raw normals carry pore-scale noise; lit dots would sparkle with
 * it. A few passes keep the nose, brows and lips but drop the noise.
 */
export const NORMAL_SMOOTHING_PASSES = 4;

/** Head rotation limits (P1.FACE.07) plus margin, for dropping surface that is never seen. */
export const VIEW_LIMITS = { yawDeg: 25, pitchDeg: 12, margin: 0.2 } as const;

export interface LuminanceMap {
  width: number;
  height: number;
  data: Uint8Array;
}

/** Parses a binary 8-bit PGM (P5), as texture.py writes it. */
export function parsePgm(bytes: Uint8Array): LuminanceMap {
  // Header: "P5", width, height, maxval, separated by whitespace, then one whitespace byte.
  const fields: string[] = [];
  let i = 0;
  while (fields.length < 4 && i < bytes.length) {
    while (i < bytes.length && /\s/.test(String.fromCharCode(bytes[i] ?? 0))) i += 1;
    let field = '';
    while (i < bytes.length && !/\s/.test(String.fromCharCode(bytes[i] ?? 0))) {
      field += String.fromCharCode(bytes[i] ?? 0);
      i += 1;
    }
    fields.push(field);
  }
  const [magic, w, h, max] = fields;
  const width = Number(w);
  const height = Number(h);
  if (magic !== 'P5' || max !== '255' || !(width > 0) || !(height > 0)) {
    throw new Error('PGM: expected an 8-bit binary (P5) image.');
  }
  const data = bytes.subarray(i + 1, i + 1 + width * height);
  if (data.length !== width * height) throw new Error('PGM: pixel data is truncated.');
  return { width, height, data };
}

/**
 * Bilinear luminance (0–255) at glTF UV, clamped to the edge. The scan texture is a photogrammetry
 * atlas, so wrapping (the glTF default) would blend a chart on one edge with an unrelated chart
 * on the opposite edge.
 */
export function sampleLuminance(map: LuminanceMap, u: number, v: number): number {
  const x = Math.min(1, Math.max(0, u)) * map.width - 0.5;
  const y = Math.min(1, Math.max(0, v)) * map.height - 0.5;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const at = (px: number, py: number) => {
    const wx = Math.min(map.width - 1, Math.max(0, px));
    const wy = Math.min(map.height - 1, Math.max(0, py));
    return map.data[wy * map.width + wx] ?? 0;
  };
  const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
  const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}

/** Mulberry32: small, seeded, good enough to place points reproducibly. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Value at percentile `p` (0–1) of `values`. */
export function percentile(values: ArrayLike<number>, p: number): number {
  const sorted = Float64Array.from(values).sort();
  if (sorted.length === 0) return 0;
  const at = Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))));
  return sorted[at] ?? 0;
}

/**
 * Maps every vertex to a welded vertex at the same position. The glTF export splits vertices
 * along UV seams (the scan is almost one UV island per triangle), so without welding every
 * triangle would look like a separate patch and curvature would be meaningless.
 */
export function weld(positions: Float32Array): { map: Uint32Array; count: number } {
  const map = new Uint32Array(positions.length / 3);
  const keys = new Map<string, number>();
  for (let i = 0; i < map.length; i += 1) {
    const key = `${positions[i * 3]},${positions[i * 3 + 1]},${positions[i * 3 + 2]}`;
    let id = keys.get(key);
    if (id === undefined) {
      id = keys.size;
      keys.set(key, id);
    }
    map[i] = id;
  }
  return { map, count: keys.size };
}

function faceNormal(p: Float32Array, a: number, b: number, c: number, out: Vector3): Vector3 {
  const ax = p[a * 3] ?? 0;
  const ay = p[a * 3 + 1] ?? 0;
  const az = p[a * 3 + 2] ?? 0;
  const ux = (p[b * 3] ?? 0) - ax;
  const uy = (p[b * 3 + 1] ?? 0) - ay;
  const uz = (p[b * 3 + 2] ?? 0) - az;
  const vx = (p[c * 3] ?? 0) - ax;
  const vy = (p[c * 3 + 1] ?? 0) - ay;
  const vz = (p[c * 3 + 2] ?? 0) - az;
  // Unnormalized: its length is twice the triangle area, so summing it area-weights normals.
  return out.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

/** Area-weighted unit normal per welded vertex. */
export function weldedNormals(mesh: GlbMesh, weldMap: Uint32Array, count: number): Float32Array {
  const normals = new Float32Array(count * 3);
  const n = new Vector3();
  for (let f = 0; f < mesh.indices.length; f += 3) {
    const a = mesh.indices[f] ?? 0;
    const b = mesh.indices[f + 1] ?? 0;
    const c = mesh.indices[f + 2] ?? 0;
    faceNormal(mesh.positions, a, b, c, n);
    for (const v of [a, b, c]) {
      const w = weldMap[v] ?? 0;
      normals[w * 3] = (normals[w * 3] ?? 0) + n.x;
      normals[w * 3 + 1] = (normals[w * 3 + 1] ?? 0) + n.y;
      normals[w * 3 + 2] = (normals[w * 3 + 2] ?? 0) + n.z;
    }
  }
  for (let w = 0; w < count; w += 1) {
    n.fromArray(normals, w * 3).normalize();
    n.toArray(normals, w * 3);
  }
  return normals;
}

/**
 * Curvature per welded vertex, 0–1: mean normal deviation (1 − n·n) to its edge neighbours,
 * divided by the given percentile so a few noisy spikes do not flatten everything else.
 */
export function weldedCurvature(
  mesh: GlbMesh,
  weldMap: Uint32Array,
  normals: Float32Array,
  count: number,
  normalizeAt: number = SAMPLE_WEIGHTS.curvaturePercentile,
): Float32Array {
  const sum = new Float32Array(count);
  const edges = new Uint32Array(count);
  const dot = (i: number, j: number) =>
    (normals[i * 3] ?? 0) * (normals[j * 3] ?? 0) +
    (normals[i * 3 + 1] ?? 0) * (normals[j * 3 + 1] ?? 0) +
    (normals[i * 3 + 2] ?? 0) * (normals[j * 3 + 2] ?? 0);
  for (let f = 0; f < mesh.indices.length; f += 3) {
    for (let e = 0; e < 3; e += 1) {
      const i = weldMap[mesh.indices[f + e] ?? 0] ?? 0;
      const j = weldMap[mesh.indices[f + ((e + 1) % 3)] ?? 0] ?? 0;
      if (i === j) continue;
      const d = 1 - dot(i, j);
      sum[i] = (sum[i] ?? 0) + d;
      sum[j] = (sum[j] ?? 0) + d;
      edges[i] = (edges[i] ?? 0) + 1;
      edges[j] = (edges[j] ?? 0) + 1;
    }
  }
  const raw = sum.map((s, i) => ((edges[i] ?? 0) > 0 ? s / (edges[i] ?? 1) : 0));
  const scale = percentile(raw, normalizeAt);
  return raw.map((c) => (scale > 0 ? Math.min(1, c / scale) : 0));
}

/**
 * Smooths unit normals per welded vertex: each pass sets a normal to the normalized sum of itself
 * and its edge neighbours. Returns a new array; the input is not modified.
 */
export function smoothNormals(
  mesh: GlbMesh,
  weldMap: Uint32Array,
  normals: Float32Array,
  count: number,
  passes: number = NORMAL_SMOOTHING_PASSES,
): Float32Array {
  let current = Float32Array.from(normals);
  for (let pass = 0; pass < passes; pass += 1) {
    const next = Float32Array.from(current);
    for (let f = 0; f < mesh.indices.length; f += 3) {
      for (let e = 0; e < 3; e += 1) {
        const i = weldMap[mesh.indices[f + e] ?? 0] ?? 0;
        const j = weldMap[mesh.indices[f + ((e + 1) % 3)] ?? 0] ?? 0;
        if (i === j) continue;
        // Every edge is seen by two triangles on a closed surface; both add, which only weights it.
        for (let a = 0; a < 3; a += 1) {
          next[i * 3 + a] = (next[i * 3 + a] ?? 0) + (current[j * 3 + a] ?? 0);
          next[j * 3 + a] = (next[j * 3 + a] ?? 0) + (current[i * 3 + a] ?? 0);
        }
      }
    }
    for (let w = 0; w < count; w += 1) {
      const x = next[w * 3] ?? 0;
      const y = next[w * 3 + 1] ?? 0;
      const z = next[w * 3 + 2] ?? 0;
      const length = Math.hypot(x, y, z);
      if (length > 0) {
        next[w * 3] = x / length;
        next[w * 3 + 1] = y / length;
        next[w * 3 + 2] = z / length;
      } else {
        next.set(current.subarray(w * 3, w * 3 + 3), w * 3);
      }
    }
    current = next;
  }
  return current;
}

/** Unit vectors from the head towards every extreme camera direction (P1.FACE.07 limits). */
export function viewDirections(limits = VIEW_LIMITS): Vector3[] {
  const toRad = Math.PI / 180;
  const dirs: Vector3[] = [];
  for (const yaw of [-limits.yawDeg, 0, limits.yawDeg]) {
    for (const pitch of [-limits.pitchDeg, 0, limits.pitchDeg]) {
      const y = yaw * toRad;
      const p = pitch * toRad;
      dirs.push(new Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)));
    }
  }
  return dirs;
}

/** True if a surface with unit normal `n` faces at least one camera direction (within margin). */
export function isVisible(
  n: Vector3,
  dirs: readonly Vector3[],
  margin: number = VIEW_LIMITS.margin,
) {
  return dirs.some((d) => n.dot(d) > -margin);
}

const MORTON_BITS = 10;

/** 30-bit Morton code of a point in [-extent, extent]³ around `center`. */
function morton(x: number, y: number, z: number, center: number[], extent: number): number {
  const max = (1 << MORTON_BITS) - 1;
  const cell = (v: number, c: number) =>
    Math.min(max, Math.max(0, Math.floor(((v - c) / extent + 1) * 0.5 * (max + 1))));
  const q = [cell(y, center[1] ?? 0), cell(x, center[0] ?? 0), cell(z, center[2] ?? 0)];
  let code = 0;
  for (let bit = MORTON_BITS - 1; bit >= 0; bit -= 1) {
    for (const axis of q) code = code * 2 + ((axis >> bit) & 1);
  }
  return code;
}

/**
 * Reorders points spatially inside each tier slice ([0, low), [low, medium), [medium, high)), so
 * each tier keeps exactly the same points while neighbours in the file are neighbours in space.
 */
export function spatialOrderWithinTiers(points: FacePoints): FacePoints {
  const { positions, luminance, normals, tiers } = points;
  const count = luminance.length;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count * 3; i += 1) {
    const a = i % 3;
    min[a] = Math.min(min[a] ?? Infinity, positions[i] ?? 0);
    max[a] = Math.max(max[a] ?? -Infinity, positions[i] ?? 0);
  }
  const center = [0, 1, 2].map((a) => ((min[a] ?? 0) + (max[a] ?? 0)) / 2);
  const extent = Math.max(1e-9, ...[0, 1, 2].map((a) => ((max[a] ?? 0) - (min[a] ?? 0)) / 2));
  const codes = Array.from({ length: count }, (_, i) =>
    morton(
      positions[i * 3] ?? 0,
      positions[i * 3 + 1] ?? 0,
      positions[i * 3 + 2] ?? 0,
      center,
      extent,
    ),
  );

  const bounds = [0, tiers.low, tiers.medium, tiers.high];
  const order: number[] = [];
  for (let s = 0; s < bounds.length - 1; s += 1) {
    const slice = Array.from(
      { length: (bounds[s + 1] ?? 0) - (bounds[s] ?? 0) },
      (_, i) => (bounds[s] ?? 0) + i,
    );
    slice.sort((a, b) => (codes[a] ?? 0) - (codes[b] ?? 0) || a - b);
    order.push(...slice);
  }
  const outPositions = new Float32Array(count * 3);
  const outLuminance = new Uint8Array(count);
  const outNormals = new Float32Array(count * 3);
  order.forEach((from, to) => {
    outPositions.set(positions.subarray(from * 3, from * 3 + 3), to * 3);
    outLuminance[to] = luminance[from] ?? 0;
    outNormals.set(normals.subarray(from * 3, from * 3 + 3), to * 3);
  });
  return { positions: outPositions, luminance: outLuminance, normals: outNormals, tiers };
}

export interface SampleOptions {
  seed?: number;
  tiers?: Record<FaceTier, number>;
  /** Normal smoothing passes (default NORMAL_SMOOTHING_PASSES). */
  smoothing?: number;
}

export interface SampleStats {
  inputTriangles: number;
  visibleTriangles: number;
  weldedVertices: number;
  points: number;
  meanLuminance: number;
}

/** Samples the face. Pure apart from the seeded generator; the mesh and map are not modified. */
export function sampleFace(
  mesh: GlbMesh,
  luminance: LuminanceMap,
  options: SampleOptions = {},
): { points: FacePoints; stats: SampleStats } {
  const tiers = options.tiers ?? FACE_TIER_POINTS;
  const count = tiers.high;
  const vertexCount = mesh.positions.length / 3;
  const { map: weldMap, count: welded } = weld(mesh.positions);
  const normals = weldedNormals(mesh, weldMap, welded);
  const curvature = weldedCurvature(mesh, weldMap, normals, welded);
  // Lighting normals (P1.FACE.14): smoothed, then copied to every split vertex, so the sampler
  // interpolates one continuous field across UV seams. Density above still uses the raw normals.
  const smooth = smoothNormals(mesh, weldMap, normals, welded, options.smoothing);
  const vertexNormals = new Float32Array(vertexCount * 3);
  for (let v = 0; v < vertexCount; v += 1) {
    const w = weldMap[v] ?? 0;
    vertexNormals.set(smooth.subarray(w * 3, w * 3 + 3), v * 3);
  }

  // Darkness per vertex, from the texture at that vertex.
  const vertexLuma = new Float32Array(vertexCount);
  for (let v = 0; v < vertexCount; v += 1) {
    vertexLuma[v] = sampleLuminance(luminance, mesh.uvs[v * 2] ?? 0, mesh.uvs[v * 2 + 1] ?? 0);
  }
  const bright = percentile(vertexLuma, SAMPLE_WEIGHTS.brightPercentile);
  const dark = percentile(vertexLuma, SAMPLE_WEIGHTS.darkPercentile);
  const spread = Math.max(1, bright - dark);

  const views = viewDirections();
  const weights = new Float32Array(vertexCount);
  for (let v = 0; v < vertexCount; v += 1) {
    const w = weldMap[v] ?? 0;
    const darkness = Math.min(1, Math.max(0, (bright - (vertexLuma[v] ?? 0)) / spread));
    // Facing: the best any camera direction sees this surface, not just the straight-on view, so
    // the underside of the jaw (seen from below at the yaw and pitch limits) is not starved.
    const nx = normals[w * 3] ?? 0;
    const ny = normals[w * 3 + 1] ?? 0;
    const nz = normals[w * 3 + 2] ?? 0;
    let front = 0;
    for (const d of views) front = Math.max(front, nx * d.x + ny * d.y + nz * d.z);
    weights[v] =
      (SAMPLE_WEIGHTS.floor +
        SAMPLE_WEIGHTS.darkness * darkness +
        SAMPLE_WEIGHTS.curvature * (curvature[w] ?? 0)) *
      (1 + SAMPLE_WEIGHTS.front * front) *
      regionWeight(mesh.positions[v * 3 + 1] ?? 0, mesh.positions[v * 3 + 2] ?? 0);
  }

  // Keep only triangles some camera direction can see.
  const dirs = viewDirections();
  const n = new Vector3();
  const visible: number[] = [];
  for (let f = 0; f < mesh.indices.length; f += 3) {
    const a = mesh.indices[f] ?? 0;
    const b = mesh.indices[f + 1] ?? 0;
    const c = mesh.indices[f + 2] ?? 0;
    faceNormal(mesh.positions, a, b, c, n);
    if (n.lengthSq() === 0) continue;
    if (isVisible(n.normalize(), dirs)) visible.push(a, b, c);
  }
  if (visible.length === 0) throw new Error('sample: no triangle faces the camera.');

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(mesh.uvs, 2));
  geometry.setAttribute('normal', new BufferAttribute(vertexNormals, 3));
  geometry.setAttribute('weight', new BufferAttribute(weights, 1));
  geometry.setIndex(visible);
  const sampler = new MeshSurfaceSampler(new Mesh(geometry))
    .setWeightAttribute('weight')
    .setRandomGenerator(seededRandom(options.seed ?? 1))
    .build();

  const positions = new Float32Array(count * 3);
  const luma = new Uint8Array(count);
  const pointNormals = new Float32Array(count * 3);
  const position = new Vector3();
  const normal = new Vector3();
  const uv = new Vector2();
  let lumaSum = 0;
  for (let i = 0; i < count; i += 1) {
    // The normal is interpolated from the vertices and draws no random numbers, so the points
    // stay exactly where P1.FACE.11 put them.
    sampler.sample(position, normal, undefined, uv);
    position.toArray(positions, i * 3);
    normal.toArray(pointNormals, i * 3);
    const l = Math.round(sampleLuminance(luminance, uv.x, uv.y));
    luma[i] = l;
    lumaSum += l;
  }
  geometry.dispose();

  return {
    points: spatialOrderWithinTiers({ positions, luminance: luma, normals: pointNormals, tiers }),
    stats: {
      inputTriangles: mesh.indices.length / 3,
      visibleTriangles: visible.length / 3,
      weldedVertices: welded,
      points: count,
      meanLuminance: lumaSum / count,
    },
  };
}

export function decodeTexture(input: string, blender: string): LuminanceMap {
  // Next to the input (content/intake/), never in tmp: the map is the face texture in grey.
  const pgm = join(dirname(input), `.${basename(input)}.luma-${process.pid}.pgm`);
  try {
    const result = spawnSync(
      blender,
      [
        '--background',
        '--factory-startup',
        '--python-exit-code',
        '1',
        '--python',
        SCRIPT,
        '--',
        input,
        pgm,
      ],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    if (result.error) throw new Error(`could not start Blender: ${result.error.message}`);
    if (result.status !== 0 || !existsSync(pgm)) {
      throw new Error(`texture.py failed (exit ${String(result.status)})`);
    }
    return parsePgm(readFileSync(pgm));
  } finally {
    rmSync(pgm, { force: true });
  }
}

function main(argv: readonly string[]): number {
  const input = resolve(REPO_ROOT, flagValue(argv, '--input') ?? DEFAULT_INPUT);
  const output = resolve(REPO_ROOT, flagValue(argv, '--output') ?? DEFAULT_OUTPUT);
  const seed = Number(flagValue(argv, '--seed') ?? 1);

  if (!existsSync(input)) {
    console.error(`face:sample: input not found: ${input}`);
    console.error('Run pnpm face:prepare first, or pass --input.');
    return 1;
  }
  if (!Number.isInteger(seed)) {
    console.error('face:sample: --seed must be an integer.');
    return 1;
  }
  const blender = findBlender();
  if (!blender) {
    console.error('face:sample: Blender not found (needed to decode the texture).');
    console.error('Install it (brew install --cask blender) or point $BLENDER at the binary.');
    return 1;
  }

  try {
    const mesh = readGlbMesh(readFileSync(input));
    const { points, stats } = sampleFace(mesh, decodeTexture(input, blender), { seed });
    const bytes = encodeFaceBin(points);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, bytes);
    const brotli = brotliSize(bytes);
    console.log(JSON.stringify({ ...stats, tiers: points.tiers, bytes: bytes.byteLength, brotli }));
    if (bytes.byteLength > MAX_FILE_BYTES || brotli > MAX_BROTLI_BYTES) {
      console.error(
        `face:sample: ${bytes.byteLength} B (Brotli ${brotli} B) is over the ` +
          `${MAX_FILE_BYTES} B / ${MAX_BROTLI_BYTES} B budget.`,
      );
      return 1;
    }
    console.log(`face:sample: wrote ${relative(REPO_ROOT, output)}`);
    return 0;
  } catch (error) {
    console.error(`face:sample: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2).filter((arg) => arg !== '--'));
}
