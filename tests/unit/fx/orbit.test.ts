import { afterEach, describe, expect, it, vi } from 'vitest';

import { createOrbit, sectionWeight } from '@/fx/vortex/orbit';

const viewport = { width: 1280, height: 800 };
const frame = { delta: 1, time: 1, frame: 1 };
const pointer = { present: false, ndcX: 0, ndcY: 0 };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Home orbit', () => {
  it('eases across the viewport midpoint and reverses on scroll up', () => {
    const offsets = [1000, 800, 650, 500, 350, 200, 0];
    const weights = offsets.map((top) => sectionWeight(top, 1000));
    [0, 0, 0.15625, 0.5, 0.84375, 1, 1].forEach((expected, i) =>
      expect(weights[i]).toBeCloseTo(expected, 12),
    );
    expect(offsets.reverse().map((top) => sectionWeight(top, 1000))).toEqual(weights.reverse());
  });

  it('skips absent projects, follows open services and releases the disk after a swap', () => {
    const anchor = (top: number) => {
      const rect = () => ({ left: 100, top, width: 200, height: 200 });
      return { getBoundingClientRect: rect, closest: () => ({ getBoundingClientRect: rect }) };
    };
    const anchors = new Map([
      ['[data-orbit="hero"]', anchor(0)],
      ['[data-orbit="services"]', anchor(400)],
    ]);
    const doc = {
      body: {},
      querySelector: (selector: string) => anchors.get(selector),
      querySelectorAll: (selector: string) =>
        selector === '[data-services] details' ? [{ open: false }, { open: true }] : [],
    };
    vi.stubGlobal('document', doc);
    const { uniforms, update } = createOrbit(pointer);
    update(frame, viewport, 0, 0);
    expect([...uniforms.uWeights.value]).toEqual([0.5, 0, 0.5, 0, 0]);
    expect(uniforms.uSymbols.value[1]).toBeCloseTo(1, 3);
    expect(uniforms.uFrames.value[2]?.toArray()).toEqual([200, 500, 200, 200]);
    update(frame, viewport, 0, 1);
    expect(uniforms.uOrbit.value).toBe(0);
    anchors.clear();
    doc.body = {};
    update(frame, viewport, 0, 0);
    expect(uniforms.uOrbit.value).toBe(0);
  });
});
