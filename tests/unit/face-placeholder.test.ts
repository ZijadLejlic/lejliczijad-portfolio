import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { decodeFaceBin, encodeFaceBin, readFaceBinHeader } from '../../src/fx/face/format';
import { site } from '../../src/data/site';
import { buildPlaceholderHead } from '../../scripts/face/placeholder';
import {
  FACE_TIER_POINTS,
  MAX_BROTLI_BYTES,
  MAX_FILE_BYTES,
  brotliSize,
} from '../../scripts/face/sample';

const FACE_BIN = resolve(__dirname, '../../src/assets/fx/face.bin');

describe('placeholder head (P1.FACE.02)', () => {
  const head = buildPlaceholderHead();

  it('has the tier sizes of a scan: 35k, 20k and 10k points', () => {
    expect(head.luminance.length).toBe(FACE_TIER_POINTS.high);
    expect(head.positions.length).toBe(FACE_TIER_POINTS.high * 3);
    expect(head.tiers).toEqual(FACE_TIER_POINTS);
  });

  it('is deterministic for a seed and different for another', () => {
    expect(buildPlaceholderHead({ seed: 1 }).positions).toEqual(head.positions);
    expect(buildPlaceholderHead({ seed: 2 }).positions).not.toEqual(head.positions);
  });

  it('keeps the scan contract: head height 1.0 with the nose tip at the origin, face towards +Z', () => {
    let nose = { z: -Infinity, x: 0, y: 0 };
    let minY = Infinity;
    let crown = -Infinity;
    for (let i = 0; i < head.luminance.length; i += 1) {
      const [x, y, z] = [
        head.positions[i * 3] ?? 0,
        head.positions[i * 3 + 1] ?? 0,
        head.positions[i * 3 + 2] ?? 0,
      ];
      if (z > nose.z) nose = { z, x, y };
      // Neck and shoulders hang below the chin; only the head counts for height.
      if (Math.abs(x) < 0.25 && y > -0.34) minY = Math.min(minY, y);
      crown = Math.max(crown, y);
    }
    expect(Math.abs(nose.x)).toBeLessThan(0.05);
    expect(Math.abs(nose.y)).toBeLessThan(0.06);
    expect(crown - -0.32).toBeGreaterThan(0.97);
    expect(crown - -0.32).toBeLessThan(1.05);
    expect(minY).toBeGreaterThan(-0.34);
  });

  it('has a nose in front of the cheeks and the eye sockets sunk in', () => {
    const frontZ = (cx: number, cy: number): number => {
      let best = -Infinity;
      for (let i = 0; i < head.luminance.length; i += 1) {
        const x = head.positions[i * 3] ?? 0;
        const y = head.positions[i * 3 + 1] ?? 0;
        if (Math.hypot(x - cx, y - cy) < 0.03)
          best = Math.max(best, head.positions[i * 3 + 2] ?? 0);
      }
      return best;
    };
    expect(frontZ(0, 0.005)).toBeGreaterThan(frontZ(0.17, 0.06) + 0.04);
    expect(frontZ(0.105, 0.2)).toBeLessThan(frontZ(0.1, 0.27));
  });

  it('draws nothing the camera never sees (no back of the head)', () => {
    let behind = 0;
    for (let i = 0; i < head.luminance.length; i += 1) {
      if ((head.positions[i * 3 + 2] ?? 0) < -0.3) behind += 1;
    }
    expect(behind).toBe(0);
  });

  it('puts more points on the eyes, nose and mouth than on the cheeks', () => {
    const density = (cx: number, cy: number, r: number): number => {
      let n = 0;
      for (let i = 0; i < head.luminance.length; i += 1) {
        const x = head.positions[i * 3] ?? 0;
        const y = head.positions[i * 3 + 1] ?? 0;
        if (Math.hypot(x - cx, y - cy) < r && (head.positions[i * 3 + 2] ?? 0) > 0) n += 1;
      }
      return n;
    };
    expect(density(0, 0, 0.04)).toBeGreaterThan(density(0.17, 0.0, 0.04) * 1.5);
  });

  it('uses the full luminance range sensibly: dark hair and shadows, lighter skin', () => {
    const values = Array.from(head.luminance);
    expect(Math.min(...values)).toBeLessThan(70);
    expect(Math.max(...values)).toBeGreaterThan(150);
  });

  it('encodes within the face.bin budgets', () => {
    const bytes = encodeFaceBin(head);
    expect(bytes.byteLength).toBeLessThanOrEqual(MAX_FILE_BYTES);
    expect(brotliSize(bytes)).toBeLessThanOrEqual(MAX_BROTLI_BYTES);
  });
});

describe('src/assets/fx/face.bin', () => {
  it('is the placeholder while site.facePlaceholder is true (rerun pnpm face:placeholder)', () => {
    const file = new Uint8Array(readFileSync(FACE_BIN));
    if (!site.facePlaceholder) return;
    const expected = encodeFaceBin(buildPlaceholderHead());
    expect(Buffer.from(file).equals(Buffer.from(expected))).toBe(true);
  });

  it('is not the placeholder once site.facePlaceholder is false (P1.FACE.11)', () => {
    if (site.facePlaceholder) return;
    const file = new Uint8Array(readFileSync(FACE_BIN));
    const placeholder = encodeFaceBin(buildPlaceholderHead());
    expect(Buffer.from(file).equals(Buffer.from(placeholder))).toBe(false);
  });

  it('is a valid face.bin the loader can read', () => {
    const file = new Uint8Array(readFileSync(FACE_BIN));
    const header = readFaceBinHeader(file);
    expect(header.tiers).toEqual(FACE_TIER_POINTS);
    expect(decodeFaceBin(file).luminance.length).toBe(FACE_TIER_POINTS.high);
  });
});
