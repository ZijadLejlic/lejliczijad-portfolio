import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import {
  DECODE_SLICE_POINTS,
  FACE_BIN_BROTLI_BYTES,
  FACE_BIN_RAW_BYTES,
  FACE_SCAN_POINTS,
  FACE_SCAN_STEPS,
  FACE_SCAN_STEP_IDS,
  TIER_OPTIONS,
  fileLayout,
  formatKb,
  isStepId,
  pointsLabel,
  stepIds,
} from '@/components/lab/face-scan';
import {
  LIGHT,
  LOOK,
  captureRings,
  cloudBounds,
  dotKernel,
  fitView,
  keyLight,
  occlusionCell,
  parseHexColor,
  project,
  renderCloud,
  rimLight,
  ringDots,
  type Cloud,
  type Palette,
  type RenderRules,
} from '@/components/lab/face-scan-render';
import { decodeFaceBin, faceBinSize, FACE_MOBILE_MAX_POINTS } from '@/fx/face/format';
import { FACE_DECODE_SLICE } from '@/fx/face/loader';
import { FACE_LIGHT, FACE_LOOK } from '@/fx/face/points';

const FACE_BIN = readFileSync(resolve(import.meta.dirname, '../../../src/assets/fx/face.bin'));

// "Face scan explained" Lab experiment (P2.PAGES.09): copy that must match the real pipeline, and
// the 2D renderer behind the viewer.
describe('face scan copy', () => {
  it('quotes the real size of face.bin, raw and under Brotli', () => {
    expect(FACE_BIN.byteLength).toBe(FACE_BIN_RAW_BYTES);
    const brotli = brotliCompressSync(FACE_BIN, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    });
    expect(brotli.byteLength).toBe(FACE_BIN_BROTLI_BYTES);
  });

  it('quotes the real tiers, phone cap and decode slice', () => {
    const face = decodeFaceBin(new Uint8Array(FACE_BIN));
    expect(face.tiers).toEqual(FACE_SCAN_POINTS);
    expect(TIER_OPTIONS.find((t) => t.id === 'phone')?.points).toBe(FACE_MOBILE_MAX_POINTS);
    expect(DECODE_SLICE_POINTS).toBe(FACE_DECODE_SLICE);
  });

  it('lays the file out the way the format writes it', () => {
    const layout = fileLayout(FACE_SCAN_POINTS.high);
    const total = layout.reduce((sum, segment) => sum + segment.bytes, 0);
    expect(total).toBe(faceBinSize(FACE_SCAN_POINTS.high));
    expect(total).toBe(FACE_BIN_RAW_BYTES);
  });

  it('has five steps in pipeline order with unique ids and copy', () => {
    expect(FACE_SCAN_STEPS.map((s) => s.id)).toEqual([...FACE_SCAN_STEP_IDS]);
    for (const step of FACE_SCAN_STEPS) {
      expect(step.paragraphs.length).toBeGreaterThan(0);
      expect(step.facts.length).toBeGreaterThan(0);
      expect(step.view.trim()).not.toBe('');
    }
    const ids = FACE_SCAN_STEP_IDS.flatMap((id) => Object.values(stepIds(id)));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps the banned buzzwords out of the copy', () => {
    const copy = JSON.stringify(FACE_SCAN_STEPS).toLowerCase();
    for (const word of ['cutting-edge', 'world-class', 'seamless', 'revolutionary']) {
      expect(copy).not.toContain(word);
    }
  });

  it('formats sizes and counts in US English', () => {
    expect(formatKb(280_040)).toBe('280 KB');
    expect(pointsLabel(35_000)).toBe('35,000 points');
    expect(isStepId('pack')).toBe(true);
    expect(isStepId('nope')).toBe(false);
  });
});

describe('face scan renderer', () => {
  const palette: Palette = { text: [1, 1, 1], muted: [0.5, 0.5, 0.5], accent: [0, 0, 1] };
  const rules: RenderRules = {
    count: Infinity,
    yaw: 0,
    pitch: 0,
    intensity: 1,
    brightness: false,
    depthFade: false,
    light: false,
    rim: false,
    occlusion: false,
    slice: 0,
  };
  const cloud = (points: [number, number, number][]): Cloud => ({
    positions: new Float32Array(points.flat()),
    luminance: new Uint8Array(points.length).fill(255),
    normals: new Float32Array(points.flatMap(() => [0, 0, 1])),
  });
  const alphaAt = (out: Uint8ClampedArray, width: number, x: number, y: number): number =>
    out[(y * width + x) * 4 + 3] ?? 0;

  it('uses the levels of the hero and lights the head from the same side', () => {
    expect(LOOK.LUMA_LOW_PERCENTILE).toBe(FACE_LOOK.LUMA_LOW_PERCENTILE);
    expect(LOOK.LUMA_HIGH_PERCENTILE).toBe(FACE_LOOK.LUMA_HIGH_PERCENTILE);
    // Same signs on every axis: the copy describes the hero's light, a softer one is drawn here.
    expect(LIGHT.DIRECTION.map(Math.sign)).toEqual(FACE_LIGHT.DIRECTION.map(Math.sign));
    expect(LIGHT.RIM_DIRECTION.map(Math.sign)).toEqual(FACE_LIGHT.RIM_DIRECTION.map(Math.sign));
  });

  it('fits the whole model inside the canvas', () => {
    const bounds = { minY: -0.7, maxY: 0.65, radius: 0.78 };
    const view = fitView(400, 300, bounds);
    for (const y of [bounds.minY, bounds.maxY]) {
      const p = project(bounds.radius, y, 0, 0, view);
      expect(p.sy).toBeGreaterThanOrEqual(0);
      expect(p.sy).toBeLessThanOrEqual(300);
      expect(p.sx).toBeLessThanOrEqual(400);
    }
  });

  it('turns the head around the vertical axis', () => {
    const view = fitView(200, 200, { minY: -1, maxY: 1, radius: 1 });
    const nose = project(0, 0, 1, Math.PI / 2, view);
    // A quarter turn brings the nose (+z) to the viewer's right.
    expect(nose.sx).toBeCloseTo(view.originX + view.scale, 5);
    expect(nose.depth).toBeCloseTo(0, 5);
  });

  it('leaves the canvas transparent where there are no points', () => {
    const view = fitView(50, 50, { minY: -1, maxY: 1, radius: 1 });
    const out = new Uint8ClampedArray(50 * 50 * 4);
    renderCloud(cloud([[0, 0, 0]]), rules, view, palette, out);
    expect(alphaAt(out, 50, 0, 0)).toBe(0);
    expect(alphaAt(out, 50, 25, 25)).toBeGreaterThan(0);
  });

  it('draws only the requested prefix of points', () => {
    const view = fitView(50, 50, { minY: -1, maxY: 1, radius: 1 });
    const out = new Uint8ClampedArray(50 * 50 * 4);
    const right = project(0.8, 0, 0, 0, view);
    renderCloud(
      cloud([
        [0, 0, 0],
        [0.8, 0, 0],
      ]),
      { ...rules, count: 1 },
      view,
      palette,
      out,
    );
    expect(alphaAt(out, 50, Math.round(right.sx), Math.round(right.sy))).toBe(0);
  });

  it('hides a point right behind another one when occlusion is on', () => {
    const view = fitView(50, 50, { minY: -1, maxY: 1, radius: 1 });
    const back = cloud([[0, 0, -0.5]]);
    const both = cloud([
      [0, 0, 0.5],
      [0, 0, -0.5],
    ]);
    const outBack = new Uint8ClampedArray(50 * 50 * 4);
    const outBoth = new Uint8ClampedArray(50 * 50 * 4);
    renderCloud(back, rules, view, palette, outBack);
    renderCloud(both, { ...rules, occlusion: true }, view, palette, outBoth);
    const outFront = new Uint8ClampedArray(50 * 50 * 4);
    renderCloud(cloud([[0, 0, 0.5]]), rules, view, palette, outFront);
    // With occlusion the pair looks exactly like the front point alone.
    expect([...outBoth]).toEqual([...outFront]);
    expect(alphaAt(outBack, 50, 25, 25)).toBeGreaterThan(0);
  });

  it('colors decode slices alternately', () => {
    const view = fitView(40, 20, { minY: -0.5, maxY: 0.5, radius: 1 });
    const out = new Uint8ClampedArray(40 * 20 * 4);
    renderCloud(
      cloud([
        [-0.6, 0, 0],
        [0.6, 0, 0],
      ]),
      { ...rules, slice: 1 },
      view,
      palette,
      out,
    );
    const left = project(-0.6, 0, 0, 0, view);
    const right = project(0.6, 0, 0, 0, view);
    const blueAt = (x: number, y: number) => out[(Math.round(y) * 40 + Math.round(x)) * 4 + 2];
    const redAt = (x: number, y: number) => out[(Math.round(y) * 40 + Math.round(x)) * 4];
    expect(redAt(left.sx, left.sy)).toBe(255);
    expect(redAt(right.sx, right.sy)).toBe(0);
    expect(blueAt(right.sx, right.sy)).toBe(255);
  });

  it('lights the side facing the key light and rims the far right edge', () => {
    expect(keyLight(-0.8, 0.4, 0.4)).toBeGreaterThan(keyLight(0.8, -0.4, -0.4));
    expect(keyLight(-0.8, 0.4, 0.4)).toBeLessThanOrEqual(LIGHT.GAIN);
    expect(keyLight(0.8, -0.4, -0.4)).toBeGreaterThanOrEqual(LIGHT.SHADOW);
    expect(rimLight(0, 0, 1)).toBe(0);
    expect(rimLight(1, 0, 0)).toBeGreaterThan(0);
    expect(rimLight(-1, 0, 0)).toBe(0);
  });

  it('makes soft dots that scale with the gap between points', () => {
    expect(dotKernel(1)).toEqual([[0, 0, 1]]);
    const kernel = dotKernel(4);
    expect(kernel.find(([dx, dy]) => dx === 0 && dy === 0)?.[2]).toBe(1);
    for (const [, , w] of kernel) expect(w).toBeLessThanOrEqual(1);
    const view = fitView(800, 800, { minY: -0.7, maxY: 0.65, radius: 0.78 });
    expect(occlusionCell(view, 10_000)).toBeGreaterThan(occlusionCell(view, 35_000));
  });

  it('puts the scan rings around the head and marks the far half', () => {
    const bounds = cloudBounds(new Float32Array([0, -0.7, 0, 0, 0.65, 0, 0.78, 0, 0]), 3);
    expect(bounds.minY).toBeCloseTo(-0.7, 5);
    expect(bounds.maxY).toBeCloseTo(0.65, 5);
    const rings = captureRings(bounds);
    expect(rings).toHaveLength(3);
    const view = fitView(400, 400, bounds);
    const [eyeLevel] = rings;
    if (!eyeLevel) throw new Error('No ring.');
    const dots = ringDots(eyeLevel, 8, 0, view, 0.2);
    expect(dots.filter((d) => d.behind).length).toBeGreaterThan(0);
    expect(dots.filter((d) => !d.behind).length).toBeGreaterThan(0);
  });

  it('parses the hex color tokens and rejects anything else', () => {
    expect(parseHexColor('#ffffff')).toEqual([1, 1, 1]);
    expect(parseHexColor(' #4D7CFF ')[2]).toBe(1);
    expect(() => parseHexColor('rgb(1 2 3)')).toThrow();
  });
});
