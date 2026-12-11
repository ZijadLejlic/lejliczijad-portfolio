import { describe, expect, it, vi } from 'vitest';

import {
  FACE_MOBILE_MAX_POINTS,
  decodeFaceBin,
  encodeFaceBin,
  readFaceBinHeader,
} from '@/fx/face/format';
import {
  FACE_BIN_MAX_BYTES,
  FACE_DECODE_SLICE,
  faceBudget,
  loadFace,
  type LoadFaceOptions,
} from '@/fx/face/loader';

const COUNT = 20_000;

function sampleBin(): Uint8Array {
  const positions = new Float32Array(COUNT * 3);
  const luminance = new Uint8Array(COUNT);
  const normals = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i += 1) {
    normals[i * 3 + (i % 3)] = 1;
    positions[i * 3] = Math.sin(i) * 0.4;
    positions[i * 3 + 1] = Math.cos(i * 0.3) * 0.5;
    positions[i * 3 + 2] = (i % 97) / 200;
    luminance[i] = i % 256;
  }
  return encodeFaceBin({
    positions,
    luminance,
    normals,
    tiers: { high: COUNT, medium: 12_000, low: 6_000 },
  });
}

function respond(bytes: Uint8Array, init: ResponseInit = {}): typeof fetch {
  return vi.fn(async () => new Response(bytes as BodyInit, init)) as unknown as typeof fetch;
}

function options(over: Partial<LoadFaceOptions> & { fetch: typeof fetch }): LoadFaceOptions {
  const { fetch: fetchFn, ...rest } = over;
  return {
    url: '/_astro/face.abc.bin',
    quality: 'high',
    mobile: false,
    deps: { fetch: fetchFn, yieldTask: async () => {} },
    ...rest,
  };
}

describe('faceBudget', () => {
  const header = readFaceBinHeader(sampleBin());

  it('uses the tier prefix on desktop', () => {
    expect(faceBudget(header, 'high', false)).toBe(COUNT);
    expect(faceBudget(header, 'medium', false)).toBe(12_000);
    expect(faceBudget(header, 'low', false)).toBe(6_000);
  });

  it('caps mobile at 12k whatever the tier', () => {
    expect(faceBudget(header, 'high', true)).toBe(FACE_MOBILE_MAX_POINTS);
    expect(faceBudget(header, 'medium', true)).toBe(12_000);
    expect(faceBudget(header, 'low', true)).toBe(6_000);
  });
});

describe('loadFace', () => {
  const bin = sampleBin();
  const full = decodeFaceBin(bin);

  it('decodes the same points as decodeFaceBin', async () => {
    const face = await loadFace(options({ fetch: respond(bin) }));
    expect(face.count).toBe(COUNT);
    expect(face.positions).toEqual(full.positions);
    expect(face.luminance).toEqual(full.luminance);
    expect(face.normals).toEqual(full.normals);
    // Axis-aligned normals are in the codebook's reach: each decodes within ~10° of its axis.
    for (let i = 0; i < COUNT; i += 997) {
      expect(face.normals[i * 3 + (i % 3)] ?? 0).toBeGreaterThan(Math.cos((10.5 * Math.PI) / 180));
    }
  });

  it('decodes only the prefix a tier needs', async () => {
    const face = await loadFace(options({ fetch: respond(bin), quality: 'low' }));
    expect(face.count).toBe(6_000);
    expect(face.tier).toBe('low');
    expect(face.positions).toEqual(full.positions.slice(0, 6_000 * 3));
    expect(face.normals).toEqual(full.normals.slice(0, 6_000 * 3));
  });

  it('caps mobile at 12k', async () => {
    const face = await loadFace(options({ fetch: respond(bin), mobile: true }));
    expect(face.count).toBe(FACE_MOBILE_MAX_POINTS);
  });

  it('yields between slices so no task decodes everything', async () => {
    const yieldTask = vi.fn(async () => {});
    await loadFace({
      url: '/f.bin',
      quality: 'high',
      mobile: false,
      deps: { fetch: respond(bin), yieldTask },
    });
    expect(yieldTask).toHaveBeenCalledTimes(Math.ceil(COUNT / FACE_DECODE_SLICE) - 1);
  });

  it('requests the file at low priority from the same origin', async () => {
    const fetchFn = respond(bin);
    await loadFace(options({ fetch: fetchFn }));
    expect(fetchFn).toHaveBeenCalledWith(
      '/_astro/face.abc.bin',
      expect.objectContaining({ priority: 'low', credentials: 'same-origin' }),
    );
  });

  it('rejects a failed request', async () => {
    await expect(
      loadFace(options({ fetch: respond(new Uint8Array(), { status: 404 }) })),
    ).rejects.toThrow('request failed (404)');
  });

  it('rejects a file that is too large, declared or actual', async () => {
    const big = new Uint8Array(FACE_BIN_MAX_BYTES + 1);
    await expect(loadFace(options({ fetch: respond(big) }))).rejects.toThrow('too large');
    await expect(
      loadFace(
        options({
          fetch: respond(bin, { headers: { 'content-length': String(FACE_BIN_MAX_BYTES + 1) } }),
        }),
      ),
    ).rejects.toThrow('too large');
  });

  it('rejects a corrupt file', async () => {
    const bad = bin.slice();
    bad[0] = 0;
    await expect(loadFace(options({ fetch: respond(bad) }))).rejects.toThrow('wrong magic');
    await expect(loadFace(options({ fetch: respond(bin.slice(0, 100)) }))).rejects.toThrow(
      'size does not match',
    );
  });

  it('stops when aborted between slices', async () => {
    const controller = new AbortController();
    const yieldTask = vi.fn(async () => controller.abort());
    await expect(
      loadFace({
        url: '/f.bin',
        quality: 'high',
        mobile: false,
        signal: controller.signal,
        deps: { fetch: respond(bin), yieldTask },
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(yieldTask).toHaveBeenCalledTimes(1);
  });
});
