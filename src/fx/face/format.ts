// face.bin: the hero head as a quantized point cloud (P1.FACE.03, tech.md §7.4). Pure, no three.js:
// scripts/face/sample.ts encodes it at build time, the loader (P1.FACE.04) decodes it in the browser.
//
// Layout, little-endian:
//   0   char[4]   magic "FACE"
//   4   u16       version (FACE_BIN_VERSION)
//   6   u16       tier count T (FACE_TIERS order: high, medium, low)
//   8   u32       point count N (= points in the high tier)
//   12  f32[3]    center
//   24  f32       extent (half size of the largest axis)
//   28  u32[T]    points per tier, descending; each tier is a prefix of the full list
//   …   u8[N*3]   high bytes of x, y, z (i16 q, two's complement)
//   …   u8[N*3]   low bytes of x, y, z; position = center + (q / 32767) * extent
//   …   u8[N]     luminance of the texture at that point (0 = black, 255 = white)
//
// High and low bytes are separate planes because neighbouring points share high bytes: with points
// in spatial order inside each tier (scripts/face/sample.ts) that plane compresses well, and the
// file drops ~20 % under Brotli. A tier is still a prefix: its points are the first n of each plane.

export const FACE_BIN_MAGIC = 'FACE';
export const FACE_BIN_VERSION = 1;
export const FACE_TIERS = ['high', 'medium', 'low'] as const;
export type FaceTier = (typeof FACE_TIERS)[number];

/**
 * Most points a mobile device draws, whatever its tier (prd.md P1.FACE.03; Zijad's decision
 * 2026-11-29). A tier-3 phone gets `medium` (20k), so the loader (P1.FACE.04) takes this prefix.
 */
export const FACE_MOBILE_MAX_POINTS = 12_000;

const INT16_MAX = 32767;
const HEADER_FIXED_BYTES = 28;
const U32_BYTES = 4;

export interface FacePoints {
  /** x, y, z per point, in model units (head height 1.0, origin at the nose). */
  positions: Float32Array;
  /** 0–255 per point. */
  luminance: Uint8Array;
  /** Points per tier; every tier is a prefix of `positions`. */
  tiers: Record<FaceTier, number>;
}

export interface FaceBin extends FacePoints {
  center: [number, number, number];
  extent: number;
}

function headerBytes(): number {
  return HEADER_FIXED_BYTES + FACE_TIERS.length * U32_BYTES;
}

/** Bytes face.bin takes for `count` points. */
export function faceBinSize(count: number): number {
  return headerBytes() + count * 3 * 2 + count;
}

function bounds(positions: Float32Array): { center: [number, number, number]; extent: number } {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) {
    const axis = i % 3;
    const v = positions[i] ?? 0;
    min[axis] = Math.min(min[axis] ?? Infinity, v);
    max[axis] = Math.max(max[axis] ?? -Infinity, v);
  }
  const center = [0, 1, 2].map((a) => ((min[a] ?? 0) + (max[a] ?? 0)) / 2) as [
    number,
    number,
    number,
  ];
  const extent = Math.max(...[0, 1, 2].map((a) => ((max[a] ?? 0) - (min[a] ?? 0)) / 2));
  return { center, extent: extent > 0 ? extent : 1 };
}

/** Encodes a point cloud. Throws if the tiers are not descending prefixes of the points. */
export function encodeFaceBin(points: FacePoints): Uint8Array<ArrayBuffer> {
  const count = points.luminance.length;
  if (points.positions.length !== count * 3) {
    throw new Error('face.bin: positions must hold 3 values per luminance value.');
  }
  const counts = FACE_TIERS.map((tier) => points.tiers[tier]);
  if (counts[0] !== count) throw new Error('face.bin: the high tier must contain every point.');
  counts.forEach((n, i) => {
    if (!Number.isInteger(n) || n <= 0) throw new Error('face.bin: tier counts must be > 0.');
    if (i > 0 && n > (counts[i - 1] ?? 0)) throw new Error('face.bin: tiers must descend.');
  });

  const { center, extent } = bounds(points.positions);
  const bytes = new Uint8Array(faceBinSize(count));
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < FACE_BIN_MAGIC.length; i += 1) bytes[i] = FACE_BIN_MAGIC.charCodeAt(i);
  view.setUint16(4, FACE_BIN_VERSION, true);
  view.setUint16(6, FACE_TIERS.length, true);
  view.setUint32(8, count, true);
  center.forEach((c, i) => view.setFloat32(12 + i * 4, c, true));
  view.setFloat32(24, extent, true);
  counts.forEach((n, i) => view.setUint32(HEADER_FIXED_BYTES + i * U32_BYTES, n ?? 0, true));

  // Quantize against the f32-rounded header values, so decoding reproduces the same scale.
  const c32 = center.map((c) => Math.fround(c));
  const e32 = Math.fround(extent);
  const high = headerBytes();
  const low = high + count * 3;
  for (let i = 0; i < count * 3; i += 1) {
    const normalized = ((points.positions[i] ?? 0) - (c32[i % 3] ?? 0)) / e32;
    const q = Math.max(-INT16_MAX, Math.min(INT16_MAX, Math.round(normalized * INT16_MAX)));
    const u16 = q & 0xffff;
    bytes[high + i] = u16 >> 8;
    bytes[low + i] = u16 & 0xff;
  }
  const offset = low + count * 3;
  bytes.set(points.luminance, offset);
  return bytes;
}

export interface FaceBinHeader {
  count: number;
  center: [number, number, number];
  extent: number;
  tiers: Record<FaceTier, number>;
}

/** Validates the header and total size. Throws on a wrong magic, version or size. */
export function readFaceBinHeader(bytes: Uint8Array): FaceBinHeader {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < headerBytes()) throw new Error('face.bin: file is too short.');
  const magic = String.fromCharCode(...bytes.subarray(0, 4));
  if (magic !== FACE_BIN_MAGIC) throw new Error('face.bin: wrong magic.');
  const version = view.getUint16(4, true);
  if (version !== FACE_BIN_VERSION) throw new Error(`face.bin: unsupported version ${version}.`);
  if (view.getUint16(6, true) !== FACE_TIERS.length) throw new Error('face.bin: wrong tier count.');
  const count = view.getUint32(8, true);
  if (bytes.byteLength !== faceBinSize(count)) throw new Error('face.bin: size does not match.');

  const center: [number, number, number] = [
    view.getFloat32(12, true),
    view.getFloat32(16, true),
    view.getFloat32(20, true),
  ];
  const extent = view.getFloat32(24, true);
  const tiers = Object.fromEntries(
    FACE_TIERS.map((tier, i) => [tier, view.getUint32(HEADER_FIXED_BYTES + i * U32_BYTES, true)]),
  ) as Record<FaceTier, number>;
  return { count, center, extent, tiers };
}

/**
 * Decodes points [start, end) into `positions` and `luminance` (same indices). The loader
 * (P1.FACE.04) calls this in slices so no single task blocks the main thread for long.
 */
export function decodeFaceBinRange(
  bytes: Uint8Array,
  header: FaceBinHeader,
  start: number,
  end: number,
  positions: Float32Array,
  luminance: Uint8Array,
): void {
  const high = headerBytes();
  const low = high + header.count * 3;
  const lumaOffset = low + header.count * 3;
  const { center, extent } = header;
  for (let i = start * 3; i < end * 3; i += 1) {
    // Back to a signed 16-bit value: shift into the top of an i32, then arithmetic-shift down.
    const q = ((((bytes[high + i] ?? 0) << 8) | (bytes[low + i] ?? 0)) << 16) >> 16;
    positions[i] = (center[i % 3] ?? 0) + (q / INT16_MAX) * extent;
  }
  for (let i = start; i < end; i += 1) luminance[i] = bytes[lumaOffset + i] ?? 0;
}

/** Decodes face.bin. Throws on a wrong magic, version or size. */
export function decodeFaceBin(bytes: Uint8Array): FaceBin {
  const header = readFaceBinHeader(bytes);
  const positions = new Float32Array(header.count * 3);
  const luminance = new Uint8Array(header.count);
  decodeFaceBinRange(bytes, header, 0, header.count, positions, luminance);
  return {
    positions,
    luminance,
    tiers: header.tiers,
    center: header.center,
    extent: header.extent,
  };
}
