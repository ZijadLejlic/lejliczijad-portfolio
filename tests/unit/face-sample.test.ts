import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PlaneGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readGlbMesh, type GlbMesh } from '../../scripts/face/glb';
import { findBlender } from '../../scripts/face/prepare';
import {
  FACE_TIER_POINTS,
  isVisible,
  brotliSize,
  MAX_BROTLI_BYTES,
  MAX_FILE_BYTES,
  parsePgm,
  percentile,
  REGION_WEIGHTS,
  regionWeight,
  sampleFace,
  SAMPLE_WEIGHTS,
  sampleLuminance,
  seededRandom,
  smoothNormals,
  spatialOrderWithinTiers,
  viewDirections,
  weld,
  weldedCurvature,
  weldedNormals,
  type LuminanceMap,
} from '../../scripts/face/sample';
import {
  FACE_BIN_POSITION_STEP,
  FACE_NORMAL_CODES,
  FACE_NORMALS,
  decodeFaceBin,
  encodeFaceBin,
  encodeNormal,
  faceBinSize,
} from '../../src/fx/face/format';

/** Non-indexed copy of a three geometry, the way the scan's glTF export splits every vertex. */
function meshFrom(geometry: BufferGeometry): GlbMesh {
  const flat = geometry.toNonIndexed();
  const positions = Float32Array.from(flat.getAttribute('position').array);
  const uvs = Float32Array.from(flat.getAttribute('uv').array);
  return {
    positions,
    uvs,
    indices: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
  };
}

function flatMap(value: number, width = 4, height = 4): LuminanceMap {
  return { width, height, data: new Uint8Array(width * height).fill(value) };
}

/** Left half black, right half white (u < 0.5 is dark). */
function splitMap(): LuminanceMap {
  const width = 64;
  const data = new Uint8Array(width * 4);
  for (let y = 0; y < 4; y += 1)
    for (let x = 0; x < width; x += 1) data[y * width + x] = x < 32 ? 0 : 255;
  return { width, height: 4, data };
}

const SMALL = { high: 4000, medium: 2000, low: 1000 };

describe('face.bin format', () => {
  const points = {
    positions: Float32Array.from([0, 0, 0, 1, -0.5, 0.25, -1, 0.5, -0.25, 0.3, 0.2, 0.1]),
    luminance: Uint8Array.from([0, 64, 128, 255]),
    normals: Float32Array.from([0, 0, 1, 1, 0, 0, 0, -1, 0, 0.6, 0.48, 0.64]),
    tiers: { high: 4, medium: 3, low: 1 },
  };

  it('round-trips positions within the rounding step, and luminance and tiers exactly', () => {
    const decoded = decodeFaceBin(encodeFaceBin(points));
    expect(decoded.tiers).toEqual(points.tiers);
    expect([...decoded.luminance]).toEqual([...points.luminance]);
    // Rounded to every FACE_BIN_POSITION_STEP-th i16 value: half a step off at most, plus f32 slack.
    const tolerance = ((FACE_BIN_POSITION_STEP / 2 + 0.01) * decoded.extent) / 32767;
    points.positions.forEach((v, i) =>
      expect(Math.abs((decoded.positions[i] ?? 0) - v)).toBeLessThanOrEqual(tolerance),
    );
  });

  it('round-trips normals to the nearest codebook direction (P1.FACE.14)', () => {
    const decoded = decodeFaceBin(encodeFaceBin(points));
    for (let i = 0; i < 4; i += 1) {
      const dot =
        (decoded.normals[i * 3] ?? 0) * (points.normals[i * 3] ?? 0) +
        (decoded.normals[i * 3 + 1] ?? 0) * (points.normals[i * 3 + 1] ?? 0) +
        (decoded.normals[i * 3 + 2] ?? 0) * (points.normals[i * 3 + 2] ?? 0);
      expect(dot).toBeGreaterThan(Math.cos((11 * Math.PI) / 180));
    }
  });

  it('is 8 bytes per point plus a fixed header', () => {
    expect(encodeFaceBin(points).byteLength).toBe(faceBinSize(4));
    expect(faceBinSize(1000) - faceBinSize(0)).toBe(8000);
  });

  it('refuses normals that do not match the points', () => {
    expect(() => encodeFaceBin({ ...points, normals: new Float32Array(3) })).toThrow(/normals/);
  });

  it('fits the 35k desktop tier into the 300 KB budget', () => {
    expect(faceBinSize(FACE_TIER_POINTS.high)).toBeLessThanOrEqual(MAX_FILE_BYTES);
    expect(FACE_TIER_POINTS.high).toBeLessThanOrEqual(35_000);
  });

  it('refuses tiers that are not descending prefixes of the points', () => {
    expect(() => encodeFaceBin({ ...points, tiers: { high: 3, medium: 2, low: 1 } })).toThrow(
      /high tier/,
    );
    expect(() => encodeFaceBin({ ...points, tiers: { high: 4, medium: 2, low: 3 } })).toThrow(
      /descend/,
    );
    expect(() => encodeFaceBin({ ...points, tiers: { high: 4, medium: 2, low: 0 } })).toThrow(
      /> 0/,
    );
  });

  it('refuses a wrong magic, version or size', () => {
    const bytes = encodeFaceBin(points);
    expect(() => decodeFaceBin(bytes.slice(0, bytes.length - 1))).toThrow(/size/);
    const wrongMagic = bytes.slice();
    wrongMagic[0] = 0;
    expect(() => decodeFaceBin(wrongMagic)).toThrow(/magic/);
    const wrongVersion = bytes.slice();
    wrongVersion[4] = 9;
    expect(() => decodeFaceBin(wrongVersion)).toThrow(/version/);
    // Version 1 files (no normals) are refused, not misread.
    const v1 = bytes.slice();
    v1[4] = 1;
    expect(() => decodeFaceBin(v1)).toThrow(/version 1/);
  });
});

describe('normal codebook (P1.FACE.14)', () => {
  it('has 256 unit directions, one byte per point', () => {
    expect(FACE_NORMAL_CODES).toBe(256);
    expect(FACE_NORMALS.length).toBe(256 * 3);
    for (let c = 0; c < FACE_NORMAL_CODES; c += 1) {
      const length = Math.hypot(
        FACE_NORMALS[c * 3] ?? 0,
        FACE_NORMALS[c * 3 + 1] ?? 0,
        FACE_NORMALS[c * 3 + 2] ?? 0,
      );
      expect(length).toBeCloseTo(1, 5);
    }
  });

  it('picks a code within ~10° of any direction', () => {
    const random = seededRandom(11);
    let worst = 1;
    for (let i = 0; i < 5000; i += 1) {
      const v = new Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
      const code = encodeNormal(v.x, v.y, v.z);
      expect(code).toBeGreaterThanOrEqual(0);
      expect(code).toBeLessThan(256);
      const decoded = new Vector3().fromArray(FACE_NORMALS, code * 3);
      worst = Math.min(worst, decoded.dot(v));
    }
    expect(worst).toBeGreaterThan(Math.cos((10.5 * Math.PI) / 180));
  });

  it('encodes a codebook direction as itself', () => {
    for (const code of [0, 17, 128, 255]) {
      const v = new Vector3().fromArray(FACE_NORMALS, code * 3);
      expect(encodeNormal(v.x, v.y, v.z)).toBe(code);
    }
  });
});

/** Minimal GLB writer for the reader tests: one primitive, float positions and UVs, u32 indices. */
function writeGlb(mesh: GlbMesh, node: Record<string, unknown> = { mesh: 0 }): Uint8Array {
  const parts = [mesh.positions, mesh.uvs, mesh.indices].map(
    (a) => new Uint8Array(a.buffer.slice(0)),
  );
  let offset = 0;
  const bufferViews = parts.map((p) => {
    const view = { buffer: 0, byteOffset: offset, byteLength: p.byteLength };
    offset += p.byteLength;
    return view;
  });
  const json = {
    asset: { version: '2.0' },
    nodes: [node],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2 }] }],
    buffers: [{ byteLength: offset }],
    bufferViews,
    accessors: [
      { bufferView: 0, componentType: 5126, count: mesh.positions.length / 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count: mesh.uvs.length / 2, type: 'VEC2' },
      { bufferView: 2, componentType: 5125, count: mesh.indices.length, type: 'SCALAR' },
    ],
  };
  const pad = (b: Uint8Array, fill: number) => {
    const out = new Uint8Array(Math.ceil(b.byteLength / 4) * 4).fill(fill);
    out.set(b);
    return out;
  };
  const jsonBytes = pad(new TextEncoder().encode(JSON.stringify(json)), 0x20);
  const bin = new Uint8Array(offset);
  let at = 0;
  for (const p of parts) {
    bin.set(p, at);
    at += p.byteLength;
  }
  const binBytes = pad(bin, 0);
  const total = 12 + 8 + jsonBytes.byteLength + 8 + binBytes.byteLength;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonBytes.byteLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  const binAt = 20 + jsonBytes.byteLength;
  view.setUint32(binAt, binBytes.byteLength, true);
  view.setUint32(binAt + 4, 0x004e4942, true);
  out.set(binBytes, binAt + 8);
  return out;
}

describe('readGlbMesh', () => {
  const mesh = meshFrom(new PlaneGeometry(1, 1, 2, 2));

  it('reads positions, UVs and indices back', () => {
    const read = readGlbMesh(writeGlb(mesh));
    expect([...read.positions]).toEqual([...mesh.positions]);
    expect([...read.uvs]).toEqual([...mesh.uvs]);
    expect([...read.indices]).toEqual([...mesh.indices]);
  });

  it('refuses non-GLB data and mesh nodes with a transform', () => {
    expect(() => readGlbMesh(new Uint8Array(32))).toThrow(/not a binary glTF/);
    expect(() => readGlbMesh(writeGlb(mesh, { mesh: 0, scale: [2, 2, 2] }))).toThrow(/transform/);
  });
});

describe('luminance map', () => {
  it('parses a binary PGM', () => {
    const bytes = new Uint8Array([...new TextEncoder().encode('P5\n2 1\n255\n'), 10, 200]);
    const map = parsePgm(bytes);
    expect(map).toMatchObject({ width: 2, height: 1 });
    expect([...map.data]).toEqual([10, 200]);
    expect(() => parsePgm(new TextEncoder().encode('P2\n1 1\n255\n0'))).toThrow(/P5/);
    expect(() => parsePgm(new TextEncoder().encode('P5\n2 2\n255\n\x00'))).toThrow(/truncated/);
  });

  it('samples pixel centers exactly, blends between them and clamps at the edges', () => {
    const map = { width: 2, height: 1, data: Uint8Array.from([0, 200]) };
    expect(sampleLuminance(map, 0.25, 0.5)).toBe(0);
    expect(sampleLuminance(map, 0.75, 0.5)).toBe(200);
    expect(sampleLuminance(map, 0.5, 0.5)).toBe(100);
    expect(sampleLuminance(map, 1, 0.5)).toBe(200);
    expect(sampleLuminance(map, -0.5, 0.5)).toBe(0);
  });
});

describe('geometry helpers', () => {
  it('welds vertices that share a position', () => {
    const { map, count } = weld(Float32Array.from([0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0]));
    expect(count).toBe(3);
    expect([...map]).toEqual([0, 1, 0, 1, 2]);
  });

  it('smooths normal noise but keeps unit length (P1.FACE.14)', () => {
    const sphereMesh = meshFrom(new SphereGeometry(1, 32, 16));
    const { map, count } = weld(sphereMesh.positions);
    const clean = weldedNormals(sphereMesh, map, count);
    const random = seededRandom(3);
    const noisy = clean.map((v) => v + (random() - 0.5) * 0.4);
    for (let w = 0; w < count; w += 1) {
      const n = new Vector3().fromArray(noisy, w * 3).normalize();
      n.toArray(noisy, w * 3);
    }
    const error = (normals: Float32Array) => {
      let sum = 0;
      for (let w = 0; w < count; w += 1) {
        sum +=
          1 - new Vector3().fromArray(normals, w * 3).dot(new Vector3().fromArray(clean, w * 3));
      }
      return sum / count;
    };
    const smoothed = smoothNormals(sphereMesh, map, noisy, count, 4);
    expect(error(smoothed)).toBeLessThan(error(noisy) * 0.5);
    for (let w = 0; w < count; w += 1) {
      expect(new Vector3().fromArray(smoothed, w * 3).length()).toBeCloseTo(1, 5);
    }
    // The input is not modified, and zero passes return the same values.
    expect(smoothNormals(sphereMesh, map, noisy, count, 0)).toEqual(noisy);
  });

  it('gives higher curvature on a crease than on flat surface', () => {
    // Two 1×1 grids meeting at a right angle along x = 0.
    const flat = meshFrom(new PlaneGeometry(1, 1, 8, 8).translate(-0.5, 0, 0));
    // The wall is built by swapping coordinates, not rotating, so crease vertices are bit-identical
    // (as in the scan export); a rotation leaves ~1e-17 offsets and nothing would weld.
    const wallPositions = flat.positions.map((_, i, p) => {
      const v = Math.floor(i / 3) * 3;
      const axis = i % 3;
      if (axis === 0) return 0;
      if (axis === 1) return p[v + 1] ?? 0;
      return p[v] ?? 0;
    });
    const wall = { ...flat, positions: wallPositions };
    const mesh: GlbMesh = {
      positions: Float32Array.from([...flat.positions, ...wall.positions]),
      uvs: Float32Array.from([...flat.uvs, ...wall.uvs]),
      indices: Uint32Array.from({ length: flat.indices.length + wall.indices.length }, (_, i) => i),
    };
    const { map, count } = weld(mesh.positions);
    const normals = weldedNormals(mesh, map, count);
    const curvature = weldedCurvature(mesh, map, normals, count, 1);
    const at = (x: number, z: number) => {
      for (let v = 0; v < mesh.positions.length / 3; v += 1) {
        const px = mesh.positions[v * 3] ?? 0;
        const pz = mesh.positions[v * 3 + 2] ?? 0;
        if (Math.abs(px - x) < 1e-6 && Math.abs(pz - z) < 1e-6) return curvature[map[v] ?? 0] ?? 0;
      }
      throw new Error('vertex not found');
    };
    expect(at(0, 0)).toBeGreaterThan(at(-0.5, 0) + 0.2);
    expect(at(-0.5, 0)).toBe(0);
  });

  it('drops only surface the camera never sees', () => {
    const dirs = viewDirections();
    expect(isVisible(new Vector3(0, 0, 1), dirs)).toBe(true);
    expect(isVisible(new Vector3(1, 0, 0), dirs)).toBe(true);
    expect(isVisible(new Vector3(0, 0, -1), dirs)).toBe(false);
  });

  it('percentile and the seeded generator are deterministic', () => {
    expect(percentile([5, 1, 3, 2, 4], 0.5)).toBe(3);
    const a = seededRandom(7);
    const b = seededRandom(7);
    const values = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(values);
    values.forEach((v) => expect(v).toBeGreaterThanOrEqual(0));
    values.forEach((v) => expect(v).toBeLessThan(1));
  });
});

describe('regionWeight (P1.FACE.16)', () => {
  it('gives the face full weight and thins the neck and the back of the head', () => {
    expect(regionWeight(0, 0.4)).toBe(1);
    expect(regionWeight(-0.6, 0.4)).toBeCloseTo(REGION_WEIGHTS.neck);
    expect(regionWeight(0, -0.4)).toBeCloseTo(REGION_WEIGHTS.back);
    expect(regionWeight(-0.6, -0.4)).toBeCloseTo(REGION_WEIGHTS.neck * REGION_WEIGHTS.back);
  });

  it('changes gradually, so no edge shows in the scan', () => {
    for (let v = -0.7; v < 0.6; v += 0.01) {
      expect(Math.abs(regionWeight(v + 0.01, 0.4) - regionWeight(v, 0.4))).toBeLessThan(0.1);
      expect(Math.abs(regionWeight(0, v + 0.01) - regionWeight(0, v))).toBeLessThan(0.1);
    }
  });
});

describe('sampleFace', () => {
  const sphere = meshFrom(new SphereGeometry(1, 48, 24));

  it('writes the requested tiers and never places points on the hidden back', () => {
    const { points, stats } = sampleFace(sphere, flatMap(128), { tiers: SMALL });
    expect(points.tiers).toEqual(SMALL);
    expect(points.luminance.length).toBe(SMALL.high);
    expect(stats.visibleTriangles).toBeLessThan(stats.inputTriangles);
    let behind = 0;
    for (let i = 0; i < SMALL.high; i += 1) {
      const z = points.positions[i * 3 + 2] ?? 0;
      expect(z).toBeGreaterThan(-0.75);
      if (z < 0) behind += 1;
    }
    // The sides stay: the head turns ±25°, so some surface past the profile is visible.
    expect(behind).toBeGreaterThan(0);
  });

  it('stores a unit outward normal per point (P1.FACE.14)', () => {
    const { points } = sampleFace(sphere, flatMap(128), { tiers: SMALL });
    expect(points.normals.length).toBe(SMALL.high * 3);
    for (let i = 0; i < SMALL.high; i += 1) {
      const n = new Vector3().fromArray(points.normals, i * 3);
      const radial = new Vector3().fromArray(points.positions, i * 3).normalize();
      expect(n.length()).toBeCloseTo(1, 4);
      // On a sphere the smoothed, interpolated normal is the radial direction, give or take (the
      // UV sphere's poles, where many thin triangles meet, are the worst).
      expect(n.dot(radial)).toBeGreaterThan(0.97);
    }
  });

  it('places the same points whatever the normal smoothing', () => {
    const raw = sampleFace(sphere, flatMap(128), { tiers: SMALL, smoothing: 0 }).points;
    const smooth = sampleFace(sphere, flatMap(128), { tiers: SMALL, smoothing: 6 }).points;
    expect(smooth.positions).toEqual(raw.positions);
    expect(smooth.luminance).toEqual(raw.luminance);
  });

  it('puts more points on dark texture, and stores the luminance it sampled', () => {
    const plane = meshFrom(new PlaneGeometry(2, 2, 16, 16));
    const { points } = sampleFace(plane, splitMap(), { tiers: SMALL });
    let darkSide = 0;
    for (let i = 0; i < SMALL.high; i += 1) {
      const x = points.positions[i * 3] ?? 0;
      const l = points.luminance[i] ?? 0;
      if (x < -0.05) {
        darkSide += 1;
        expect(l).toBeLessThan(40);
      } else if (x > 0.05) {
        expect(l).toBeGreaterThan(215);
      }
    }
    // Flat plane, so only darkness differs: (floor + darkness) / floor times the density on the
    // dark half (1.4× with 0.3 and 0.12); blending at the seam takes some of it back.
    const ideal = (SAMPLE_WEIGHTS.floor + SAMPLE_WEIGHTS.darkness) / SAMPLE_WEIGHTS.floor;
    expect(darkSide / (SMALL.high - darkSide)).toBeGreaterThan(ideal * 0.6);
  });

  it('is reproducible for a seed, and every tier prefix covers the whole surface', () => {
    const one = encodeFaceBin(sampleFace(sphere, flatMap(128), { tiers: SMALL, seed: 3 }).points);
    const two = encodeFaceBin(sampleFace(sphere, flatMap(128), { tiers: SMALL, seed: 3 }).points);
    const other = encodeFaceBin(sampleFace(sphere, flatMap(128), { tiers: SMALL, seed: 4 }).points);
    expect(Buffer.from(one).equals(Buffer.from(two))).toBe(true);
    expect(Buffer.from(one).equals(Buffer.from(other))).toBe(false);

    // The low tier alone still reaches both sides and top and bottom of the visible sphere.
    const decoded = decodeFaceBin(one);
    const low = decoded.positions.subarray(0, decoded.tiers.low * 3);
    const axis = (a: number) => [...low.filter((_, i) => i % 3 === a)];
    expect(Math.min(...axis(0))).toBeLessThan(-0.9);
    expect(Math.max(...axis(0))).toBeGreaterThan(0.9);
    expect(Math.min(...axis(1))).toBeLessThan(-0.9);
    expect(Math.max(...axis(1))).toBeGreaterThan(0.9);
  });
});

describe('spatialOrderWithinTiers', () => {
  const sphere = meshFrom(new SphereGeometry(1, 32, 16));

  it('keeps every tier the same set of points, and puts neighbours next to each other', () => {
    const random = seededRandom(5);
    const count = SMALL.high;
    const positions = Float32Array.from({ length: count * 3 }, () => random() * 2 - 1);
    const luminance = Uint8Array.from({ length: count }, (_, i) => i % 256);
    const normals = Float32Array.from({ length: count * 3 }, (_, i) => (i % 7) / 7);
    const sorted = spatialOrderWithinTiers({ positions, luminance, normals, tiers: SMALL });
    // Every normal travels with its point.
    for (let to = 0; to < count; to += 50) {
      const x = sorted.positions[to * 3];
      const from = positions.findIndex((v, i) => i % 3 === 0 && v === x) / 3;
      expect([...sorted.normals.subarray(to * 3, to * 3 + 3)]).toEqual([
        ...normals.subarray(from * 3, from * 3 + 3),
      ]);
    }

    const key = (p: Float32Array, l: Uint8Array, i: number) =>
      `${p[i * 3]},${p[i * 3 + 1]},${p[i * 3 + 2]},${l[i]}`;
    const slice = (p: Float32Array, l: Uint8Array, from: number, to: number) =>
      Array.from({ length: to - from }, (_, i) => key(p, l, from + i)).sort();
    for (const [from, to] of [
      [0, SMALL.low],
      [SMALL.low, SMALL.medium],
      [SMALL.medium, SMALL.high],
    ] as const) {
      expect(slice(sorted.positions, sorted.luminance, from, to)).toEqual(
        slice(positions, luminance, from, to),
      );
    }

    const meanStep = (p: Float32Array) => {
      let sum = 0;
      for (let i = 1; i < SMALL.low; i += 1) {
        sum += Math.hypot(
          (p[i * 3] ?? 0) - (p[i * 3 - 3] ?? 0),
          (p[i * 3 + 1] ?? 0) - (p[i * 3 - 2] ?? 0),
          (p[i * 3 + 2] ?? 0) - (p[i * 3 - 1] ?? 0),
        );
      }
      return sum / (SMALL.low - 1);
    };
    expect(meanStep(sorted.positions)).toBeLessThan(meanStep(positions) / 4);
  });

  it('makes face.bin compress under Brotli', () => {
    // Real-scan density (35k points over the head); the gain shrinks with sparser points.
    const tiers = { high: 30_000, medium: 15_000, low: 5000 };
    const { points } = sampleFace(sphere, flatMap(128), { tiers });
    const unsorted = { ...points };
    // Shuffle back into random order to compare against the spatial order sampleFace returns.
    const random = seededRandom(9);
    const order = Array.from({ length: tiers.high }, (_, i) => i).sort(() => random() - 0.5);
    unsorted.positions = Float32Array.from(
      order.flatMap((i) => [...points.positions.subarray(i * 3, i * 3 + 3)]),
    );
    unsorted.luminance = Uint8Array.from(order.map((i) => points.luminance[i] ?? 0));
    const sortedSize = brotliSize(encodeFaceBin(points));
    expect(sortedSize).toBeLessThan(brotliSize(encodeFaceBin(unsorted)) * 0.9);
  });
});

// The full CLI needs Blender to decode the texture, which only runs locally (tech.md §2); CI skips
// this block. Input: the synthetic head from tests/fixtures/face, cleaned by face:prepare.
const blender = findBlender();

describe.skipIf(!blender)('face:sample on a synthetic head', { timeout: 120_000 }, () => {
  let dir: string;
  let clean: string;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'face-sample-'));
    const raw = join(dir, 'synthetic.glb');
    clean = join(dir, 'clean.glb');
    execFileSync(
      blender ?? '',
      [
        '--background',
        '--factory-startup',
        '--python-exit-code',
        '1',
        '--python',
        'tests/fixtures/face/synthetic-head.py',
        '--',
        raw,
      ],
      { stdio: 'pipe' },
    );
    execFileSync(process.execPath, ['scripts/face/prepare.ts', '--input', raw, '--output', clean], {
      stdio: 'pipe',
    });
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('writes a face.bin within budget with the three tiers', () => {
    const output = join(dir, 'face.bin');
    execFileSync(
      process.execPath,
      ['scripts/face/sample.ts', '--input', clean, '--output', output],
      {
        stdio: 'pipe',
      },
    );
    const bytes = readFileSync(output);
    expect(bytes.byteLength).toBeLessThanOrEqual(MAX_FILE_BYTES);
    expect(brotliSize(bytes)).toBeLessThanOrEqual(MAX_BROTLI_BYTES);
    const face = decodeFaceBin(bytes);
    expect(face.tiers).toEqual(FACE_TIER_POINTS);
    // The temporary luminance map next to the input is gone.
    expect(execFileSync('ls', ['-a', dir], { encoding: 'utf8' })).not.toMatch(/\.pgm/);
  });
});
