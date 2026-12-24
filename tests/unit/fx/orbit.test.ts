import { afterEach, describe, expect, it, vi } from 'vitest';

import { createOrbit, flightProgress, orbitLeg, sectionProgress } from '@/fx/vortex/orbit';

const viewport = { width: 1280, height: 800 };
const frame = { delta: 1, time: 1, frame: 1 };
const pointer = { present: false, ndcX: 0, ndcY: 0 };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Home orbit', () => {
  it('moves from one section to the next around the viewport midpoint', () => {
    const offsets = [1000, 800, 650, 500, 350, 200, 0];
    const progress = offsets.map((top) => sectionProgress(top, 1000));
    [0, 0, 0.25, 0.5, 0.75, 1, 1].forEach((expected, i) =>
      expect(progress[i]).toBeCloseTo(expected, 12),
    );
  });

  it('only ever mixes two neighbouring sections, without a jump where the pair changes', () => {
    const present = [0, 2, 3, 4];
    expect(orbitLeg(0, present)).toEqual({ from: 0, to: 2, mix: 0 });
    expect(orbitLeg(1.25, present)).toEqual({ from: 2, to: 3, mix: 0.25 });
    expect(orbitLeg(3, present)).toEqual({ from: 4, to: 4, mix: 0 });
    expect(orbitLeg(9, present)).toEqual({ from: 4, to: 4, mix: 0 });
    expect(orbitLeg(-1, present)).toEqual({ from: 0, to: 2, mix: 0 });
    // The end of one leg is the start of the next: the same section, alone.
    expect(orbitLeg(0.999_999, present).to).toBe(orbitLeg(1, present).from);
  });

  it('lands the light exactly on the active step, in both directions', () => {
    let active = 3;
    const rect = () => ({ left: 0, top: 0, width: 10, height: 10 });
    const anchor = {
      getBoundingClientRect: rect,
      closest: () => ({ getBoundingClientRect: rect }),
    };
    const markers = Array.from({ length: 5 }, (_, i) => ({
      getBoundingClientRect: rect,
      parentElement: { hasAttribute: () => i === active },
    }));
    vi.stubGlobal('document', {
      body: {},
      querySelector: () => anchor,
      querySelectorAll: (selector: string) => (selector.includes('process') ? markers : []),
    });
    const { uniforms, update } = createOrbit(pointer);
    const step = { ...frame, delta: 1 / 60 };
    update(step, viewport, 0, 0);
    expect(uniforms.uProgress.value).toBeGreaterThan(0);
    expect(uniforms.uProgress.value).toBeLessThan(1);
    for (let i = 0; i < 180; i += 1) update(step, viewport, 0, 0);
    expect(uniforms.uProgress.value).toBe(3);
    active = 1;
    for (let i = 0; i < 180; i += 1) update(step, viewport, 0, 0);
    expect(uniforms.uProgress.value).toBe(1);
  });

  it('travels through the sections on a jump instead of teleporting', () => {
    let contactTop = 4000;
    const at = (top: () => number) => {
      const rect = () => ({ left: 0, top: top(), width: 10, height: 10 });
      return { getBoundingClientRect: rect, closest: () => ({ getBoundingClientRect: rect }) };
    };
    vi.stubGlobal('document', {
      body: {},
      querySelector: (selector: string) =>
        selector.includes('hero') ? at(() => 0) : at(() => contactTop),
      querySelectorAll: () => [],
    });
    const { uniforms, update } = createOrbit(pointer);
    const step = { ...frame, delta: 1 / 60 };
    update(step, viewport, 0, 0);
    expect([uniforms.uFrom.value, uniforms.uMix.value]).toEqual([0, 0]);
    contactTop = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 180; i += 1) {
      update(step, viewport, 0, 0);
      seen.add(uniforms.uFrom.value);
    }
    expect([...seen]).toEqual([0, 1, 2, 3, 4]);
    expect(uniforms.uMix.value).toBe(0);
  });

  it('opens the tunnel as the hero leaves and closes it as the projects arrive', () => {
    // Section top and stage bottom as the page scrolls one way; the way back reads the same values.
    const stops = [
      [800, 2000],
      [520, 1720],
      [320, 1520],
      [-400, 800],
      [-620, 580],
      [-840, 360],
    ] as const;
    const progress = stops.map(([top, bottom]) => flightProgress(top, bottom, 800));
    [0, 0.5, 1, 1, 1.5, 2].forEach((expected, i) => expect(progress[i]).toBeCloseTo(expected, 12));
  });

  it('flies through the tunnel between the hero and the work, and keeps its place without it', () => {
    let stage: { top: number; bottom: number } | null = { top: -500, bottom: 900 };
    const at = (top: number) => {
      const rect = () => ({ left: 0, top, width: 10, height: 10 });
      return { getBoundingClientRect: rect, closest: () => ({ getBoundingClientRect: rect }) };
    };
    const tops: Record<string, number> = { hero: -1200, work: -400 };
    vi.stubGlobal('document', {
      body: {},
      querySelector: (selector: string) =>
        at(Object.entries(tops).find(([id]) => selector.includes(id))?.[1] ?? 4000),
      querySelectorAll: () => [],
    });
    const { uniforms, update, workShare } = createOrbit(pointer, () => stage);
    update(frame, viewport, 0, 0);
    expect(workShare()).toBe(0);
    // Section 5 is the tunnel; the page has scrolled 1.5 screens since the hero.
    expect([uniforms.uFrom.value, uniforms.uTo.value, uniforms.uMix.value]).toEqual([5, 1, 0]);
    expect(uniforms.uFlight.value).toBe(1.5);

    stage = { top: -1500, bottom: 0 };
    for (let i = 0; i < 10; i += 1) update(frame, viewport, 0, 0);
    expect([uniforms.uFrom.value, uniforms.uMix.value]).toEqual([1, 0]);
    expect(workShare()).toBe(1);
    // The stage goes away above the viewport: the work ring stays where it is, with no jump.
    stage = null;
    update({ ...frame, delta: 1 / 60 }, viewport, 0, 0);
    expect([uniforms.uFrom.value, uniforms.uMix.value]).toEqual([1, 0]);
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
    expect([uniforms.uFrom.value, uniforms.uTo.value]).toEqual([0, 2]);
    expect(uniforms.uMix.value).toBeCloseTo(0.5, 12);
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
