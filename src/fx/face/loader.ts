// Loads face.bin and decodes the points the device will draw (P1.FACE.04, tech.md §7.4).
//
// The caller (initFx, once the vortex is running, so after LCP) passes the URL of the hashed asset
// (`/_astro/*`, served immutable). Only the prefix the tier needs is decoded, and in slices with a
// yield between them, so no task blocks the main thread for anywhere near 50 ms.

import type { Quality } from '@/fx/core/capabilities';

import { decodeFaceBinRange, readFaceBinHeader, type FaceBinHeader, type FaceTier } from './format';

/** Points decoded per slice (~0.1–0.3 ms each on a mid phone), then the loader yields. */
export const FACE_DECODE_SLICE = 8192;
/** The file is ~185 KB under Brotli; anything past this is the wrong file, not a face. */
export const FACE_BIN_MAX_BYTES = 512 * 1024;

export interface LoadedFace {
  /** x, y, z per point, in model units (head height 1.0, origin at the nose). */
  positions: Float32Array;
  /** 0–255 per point. */
  luminance: Uint8Array;
  /** Unit surface normal per point (x, y, z), in model space (P1.FACE.14). */
  normals: Float32Array;
  count: number;
  tier: FaceTier;
  tiers: FaceBinHeader['tiers'];
}

export interface FaceLoaderDeps {
  fetch: typeof fetch;
  /** A new macrotask, so input and rendering can run between decode slices. */
  yieldTask: () => Promise<void>;
}

export interface LoadFaceOptions {
  url: string;
  /** Result of capability detection. `static` draws no face, so the caller never loads one. */
  quality: Exclude<Quality, 'static'>;
  mobile: boolean;
  signal?: AbortSignal;
  deps?: Partial<FaceLoaderDeps>;
}

/**
 * How many points to draw: the tier's prefix. A phone gets all of them (Zijad's decision
 * 2026-12-25), because on a small dense screen fewer points means coarser dots; only the low tier
 * keeps its short prefix there.
 */
export function faceBudget(
  header: Pick<FaceBinHeader, 'count' | 'tiers'>,
  quality: FaceTier,
  mobile: boolean,
): number {
  const tier = mobile && quality !== 'low' ? 'high' : quality;
  return Math.min(header.tiers[tier], header.count);
}

function yieldTask(): Promise<void> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new DOMException('Face load aborted.', 'AbortError');
}

export async function loadFace(options: LoadFaceOptions): Promise<LoadedFace> {
  const { url, quality, mobile, signal } = options;
  const doFetch = options.deps?.fetch ?? fetch;
  const yieldNow = options.deps?.yieldTask ?? yieldTask;

  // `priority` is a hint: the face must never compete with the HTML, fonts or the vortex.
  const response = await doFetch(url, { signal, priority: 'low', credentials: 'same-origin' });
  if (!response.ok) throw new Error(`face.bin: request failed (${response.status}).`);
  const declared = Number(response.headers.get('content-length'));
  if (declared > FACE_BIN_MAX_BYTES) throw new Error('face.bin: file is too large.');

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > FACE_BIN_MAX_BYTES) throw new Error('face.bin: file is too large.');
  throwIfAborted(signal);

  const header = readFaceBinHeader(bytes);
  const count = faceBudget(header, quality, mobile);
  const positions = new Float32Array(count * 3);
  const luminance = new Uint8Array(count);
  const normals = new Float32Array(count * 3);
  for (let start = 0; start < count; start += FACE_DECODE_SLICE) {
    decodeFaceBinRange(
      bytes,
      header,
      start,
      Math.min(start + FACE_DECODE_SLICE, count),
      positions,
      luminance,
      normals,
    );
    if (start + FACE_DECODE_SLICE < count) {
      await yieldNow();
      throwIfAborted(signal);
    }
  }
  return { positions, luminance, normals, count, tiers: header.tiers, tier: quality };
}
