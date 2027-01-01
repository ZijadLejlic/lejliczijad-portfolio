import { DataTexture } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createOrbit,
  flightProgress,
  orbitLeg,
  sectionProgress,
  trailBend,
  trailLane,
} from '@/fx/vortex/orbit';

const viewport = { width: 1280, height: 800 };
const frame = { delta: 1, time: 1, frame: 1 };
const pointer = { present: false, ndcX: 0, ndcY: 0 };

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A Home service as orbit.ts sees it: it only asks for `data-active`. */
function service(active: boolean) {
  return {
    active,
    hasAttribute() {
      return this.active;
    },
  };
}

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
      querySelector: (selector: string) => (/magnetic|clients/.test(selector) ? null : anchor),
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
      const rect = () => ({ left: 0, top: top(), bottom: top() + 10, width: 10, height: 10 });
      return { getBoundingClientRect: rect, closest: () => ({ getBoundingClientRect: rect }) };
    };
    vi.stubGlobal('document', {
      body: {},
      querySelector: (selector: string) =>
        /magnetic|clients/.test(selector)
          ? null
          : at(() => (selector.includes('hero') ? 0 : contactTop)),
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
    // Section 7 is the trail between the services and the process.
    expect([...seen]).toEqual([0, 1, 2, 7, 3, 4]);
    expect(uniforms.uMix.value).toBe(0);
  });

  it('opens the tunnel as the hero leaves and closes it as the projects arrive', () => {
    // Section top and stage bottom as the page scrolls one way; the way back reads the same values.
    const stops = [
      [800, 1060],
      [580, 840],
      [440, 700],
      [420, 680],
      [280, 540],
      [140, 400],
    ] as const;
    const progress = stops.map(([top, bottom]) => flightProgress(top, bottom, 800));
    [0, 0.5, 1, 1, 1.5, 2].forEach((expected, i) => expect(progress[i]).toBeCloseTo(expected, 12));
  });

  it('opens the tunnel fully before it closes, also on the short stage of a phone', () => {
    // 390 × 664: the section starts 190 px above the end of the stage (SelectedWork.astro).
    const seen = Array.from({ length: 700 }, (_, y) => flightProgress(664 - y, 854 - y, 664));
    expect(seen.some((progress) => Math.abs(progress - 1) < 0.05)).toBe(true);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBe(2);
  });

  it('flies through the tunnel between the hero and the work, and keeps its place without it', () => {
    let stage: { top: number; bottom: number } | null = { top: -500, bottom: 900 };
    const at = (top: number) => {
      const rect = () => ({ left: 0, top, bottom: top + 10, width: 10, height: 10 });
      return { getBoundingClientRect: rect, closest: () => ({ getBoundingClientRect: rect }) };
    };
    const tops: Record<string, number> = { hero: -1200, work: -400 };
    vi.stubGlobal('document', {
      body: {},
      querySelector: (selector: string) =>
        /magnetic|clients/.test(selector)
          ? null
          : at(Object.entries(tops).find(([id]) => selector.includes(id))?.[1] ?? 4000),
      querySelectorAll: () => [],
    });
    const { uniforms, update, workShare, intensity } = createOrbit(pointer, () => stage);
    update(frame, viewport, 0, 0);
    expect(workShare()).toBe(0);
    // Section 5 is the tunnel; the page has scrolled 1.5 screens since the hero.
    expect([uniforms.uFrom.value, uniforms.uTo.value, uniforms.uMix.value]).toEqual([5, 1, 0]);
    expect(uniforms.uFlight.value).toBe(1.5);
    expect(intensity()).toBeCloseTo(0.7);

    stage = { top: -1500, bottom: 0 };
    for (let i = 0; i < 10; i += 1) update(frame, viewport, 0, 0);
    expect([uniforms.uFrom.value, uniforms.uMix.value]).toEqual([1, 0]);
    expect(workShare()).toBe(1);
    expect(intensity()).toBeCloseTo(0.85);
    // The stage goes away above the viewport: the work ring stays where it is, with no jump.
    stage = null;
    update({ ...frame, delta: 1 / 60 }, viewport, 0, 0);
    expect([uniforms.uFrom.value, uniforms.uMix.value]).toEqual([1, 0]);
  });

  describe('client ring', () => {
    const box = (left: number, top: number, width: number, height: number) => () => ({
      left,
      top,
      width,
      height,
    });
    /** A page whose ring is 1000 × 500 px at 0, 0 and whose first logo is at the front. */
    function open(
      tops: Record<string, number>,
      stage: () => { top: number; bottom: number } | null,
    ) {
      const section = (id: string) => ({
        getBoundingClientRect: () => box(0, tops[id] ?? 4000, 10, 10)(),
      });
      const logo = {
        getBoundingClientRect: box(400, 200, 200, 100),
        firstElementChild: { getBoundingClientRect: box(400, 400, 200, 100) },
      };
      vi.stubGlobal('document', {
        body: {},
        querySelector: (selector: string) => {
          if (selector.includes('magnetic')) return null;
          const id = /data-orbit="(\w+)"/.exec(selector)?.[1] ?? '';
          return {
            getBoundingClientRect: box(0, 0, 1000, 500),
            closest: () => section(id),
            querySelectorAll: () => Array.from({ length: 8 }, () => logo),
          };
        },
        querySelectorAll: () => [],
      });
      return createOrbit(pointer, stage);
    }

    it('takes the radii and the angle from the logos that CSS moves', () => {
      const { uniforms, update } = open({ hero: -800, clients: 0 }, () => null);
      update(frame, viewport, 0, 0);
      expect(uniforms.uClients.value.toArray()).toEqual([500, 250, 400, 200]);
      const [phase, count, half] = uniforms.uClientWay.value.toArray();
      // A quarter lap: the front of the ring, at the bottom.
      expect(phase).toBeCloseTo(Math.PI / 2, 12);
      expect([count, half]).toEqual([8, 100]);
    });

    it('comes between the hero and the tunnel, and holds when the tunnel goes away', () => {
      const tops = { hero: -800, clients: 0, work: 900 };
      let stage: { top: number; bottom: number } | null = { top: 1000, bottom: 2000 };
      const { uniforms, update } = open(tops, () => stage);
      const leg = () => [uniforms.uFrom.value, uniforms.uTo.value, uniforms.uMix.value];
      update(frame, viewport, 0, 0);
      // Section 6 is the ring, 5 the tunnel.
      expect(leg()).toEqual([6, 5, 0]);
      stage = null;
      update({ ...frame, delta: 1 / 60 }, viewport, 0, 0);
      expect(leg()).toEqual([6, 1, 0]);
    });
  });

  describe('service signs', () => {
    const step = { ...frame, delta: 1 / 60 };
    const run = (seconds: number, tick: () => void) => {
      for (let i = 0; i < seconds * 60; i += 1) tick();
    };

    function open() {
      const rect = () => ({ left: 0, top: 0, width: 10, height: 10 });
      const anchor = {
        getBoundingClientRect: rect,
        closest: () => ({ getBoundingClientRect: rect }),
      };
      const rows = Array.from({ length: 6 }, (_, i) => service(i === 0));
      vi.stubGlobal('document', {
        body: {},
        querySelector: (selector: string) => (/magnetic|clients/.test(selector) ? null : anchor),
        querySelectorAll: (selector: string) => (selector.includes('services') ? rows : []),
      });
      const { uniforms, update } = createOrbit(pointer);
      const tick = () => update(step, viewport, 0, 0);
      const show = (index: number) => rows.forEach((row, i) => (row.active = i === index));
      const sign = () => [
        uniforms.uSignFrom.value,
        uniforms.uSignTo.value,
        uniforms.uSignMix.value,
      ];
      return { tick, show, sign };
    }

    it('turns one sign into the next and rests on it', () => {
      const { tick, show, sign } = open();
      tick();
      expect(sign()).toEqual([0, 0, 0]);
      show(4);
      tick();
      expect(sign().slice(0, 2)).toEqual([0, 4]);
      run(2, tick);
      expect(sign()).toEqual([4, 4, 0]);
    });

    it('never jumps when rows are opened quickly, and ends on the last one', () => {
      const { tick, show, sign } = open();
      tick();
      show(2);
      run(0.3, tick);
      const before = sign()[2] ?? 0;
      show(5);
      tick();
      // Still on its way to 2: only the speed changed.
      expect(sign().slice(0, 2)).toEqual([0, 2]);
      expect((sign()[2] ?? 0) - before).toBeLessThan(0.05);
      run(3, tick);
      expect(sign()).toEqual([5, 5, 0]);
    });

    it('keeps the sign when every row is closed', () => {
      const { tick, show, sign } = open();
      show(3);
      run(2, tick);
      show(-1);
      run(2, tick);
      expect(sign()).toEqual([3, 3, 0]);
    });
  });

  it('gathers around the last button, follows it and clears its focus outline', () => {
    let top = 500;
    let lean = 0;
    let focused = false;
    let sectionTop = 0;
    const at = (box: () => object) => ({
      getBoundingClientRect: box,
      closest: () => ({ getBoundingClientRect: () => ({ top: sectionTop }) }),
    });
    const anchor = at(() => ({ left: 0, top: 0, width: 10, height: 10 }));
    const button = {
      ...at(() => ({ left: 600, top, bottom: top + 50, width: 140, height: 50 })),
      matches: () => focused,
      querySelector: () => at(() => ({ left: 620 + lean, top: top + 10, width: 100, height: 30 })),
    };
    vi.stubGlobal('document', {
      body: {},
      querySelector: (selector: string) =>
        selector.includes('magnetic') ? button : /hero|contact/.test(selector) ? anchor : undefined,
      querySelectorAll: () => [],
    });
    const { uniforms, update } = createOrbit(pointer);
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i += 1) update({ ...frame, delta: 1 / 60 }, viewport, 0, 0);
    };
    run(3);
    expect(uniforms.uGather.value).toBe(1);
    expect(uniforms.uButton.value.toArray()).toEqual([670, 525, 70, 25]);

    // Scroll and the magnetic lean arrive in the same frame, without a lag.
    top = 300;
    lean = 8;
    run(1 / 60);
    expect(uniforms.uButton.value.toArray()).toEqual([678, 325, 70, 25]);

    const resting = uniforms.uButtonGap.value;
    focused = true;
    run(2);
    expect(uniforms.uButtonGap.value).toBeGreaterThan(resting + 4);

    // Off screen, or away from the section, the particles go back to the large ring.
    top = 900;
    run(3);
    expect(uniforms.uGather.value).toBe(0);
    top = 300;
    sectionTop = 700;
    run(3);
    expect(uniforms.uGather.value).toBe(0);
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
        selector === '[data-services] [data-service]' ? [service(false), service(true)] : [],
    };
    vi.stubGlobal('document', doc);
    const { uniforms, update, intensity } = createOrbit(pointer);
    update(frame, viewport, 0, 0);
    expect([uniforms.uFrom.value, uniforms.uTo.value]).toEqual([0, 2]);
    expect(uniforms.uMix.value).toBeCloseTo(0.5, 12);
    // The first frame starts to turn sign 0 into the sign of the open service.
    expect([uniforms.uSignFrom.value, uniforms.uSignTo.value]).toEqual([0, 1]);
    expect(uniforms.uSignMix.value).toBeGreaterThan(0);
    expect(uniforms.uFrames.value[2]?.toArray()).toEqual([200, 500, 200, 200]);
    // A page transition fades the orbit; it never falls back to the plain vortex (P6.REF.27).
    expect(intensity()).toBeGreaterThan(0);
    update(frame, viewport, 0, 1);
    expect(uniforms.uOrbit.value).toBe(1);
    expect(intensity()).toBe(0);
    anchors.clear();
    doc.body = {};
    update(frame, viewport, 0, 0);
    expect(uniforms.uOrbit.value).toBe(0);
  });
});

describe('Home trail', () => {
  it('runs in the page margin on the side of the steps, never over the content', () => {
    // Two columns: right of the content, and close to it on a wide screen.
    expect(trailLane({ left: 635, right: 1240 }, 1280)).toBe(1260);
    expect(trailLane({ left: 950, right: 1632 }, 1920)).toBe(1672);
    // One column: the steps are on the left, and so is the trail.
    expect(trailLane({ left: 18, right: 372 }, 390)).toBe(9);
    expect(trailLane({ left: 28, right: 740 }, 768)).toBe(14);
  });

  it('bends gently, but only as far up as there is room', () => {
    expect(trailBend(-400)).toBe(200);
    expect(trailBend(10)).toBe(48);
    expect(trailBend(600, 190)).toBe(190);
    expect(trailBend(600, -5)).toBe(1);
  });

  it('takes over once the sign leaves the screen and stays until the process arrives', () => {
    let scroll = 0;
    const at = (left: number, top: number, width: number, height: number) => ({
      getBoundingClientRect: () => ({
        left,
        top: top - scroll,
        right: left + width,
        bottom: top + height - scroll,
        width,
        height,
      }),
    });
    const anchored = (anchor: ReturnType<typeof at>, section: ReturnType<typeof at>) => ({
      ...anchor,
      closest: () => section,
    });
    const anchors: Record<string, ReturnType<typeof anchored>> = {
      hero: anchored(at(700, 0, 500, 800), at(0, 0, 1280, 800)),
      services: anchored(at(635, 1100, 605, 260), at(0, 1000, 1280, 1300)),
      process: anchored(at(635, 3800, 605, 340), at(0, 3600, 1280, 700)),
    };
    const steps = Array.from({ length: 5 }, (_, i) => ({
      ...at(700, 3820 + 72 * i, 8, 8),
      parentElement: { hasAttribute: () => i === 0 },
    }));
    vi.stubGlobal('document', {
      body: {},
      querySelector: (selector: string) =>
        anchors[/data-orbit="(\w+)"\]$/.exec(selector)?.[1] ?? ''] ?? null,
      querySelectorAll: (selector: string) => (selector.includes('process') ? steps : []),
    });
    const { uniforms, update } = createOrbit(pointer);
    const leg = (y: number) => {
      scroll = y;
      for (let i = 0; i < 5; i += 1) update(frame, viewport, 0, 0);
      return [uniforms.uFrom.value, uniforms.uTo.value, uniforms.uMix.value];
    };
    // The whole sign is on screen, below the header.
    expect(leg(1020)).toEqual([2, 7, 0]);
    // The sign has gone; the rest of the services, and everything up to the process, has the trail.
    expect(leg(1340)).toEqual([7, 3, 0]);
    expect(leg(2900)).toEqual([7, 3, 0]);
    // It starts under the sign and turns to the first step below the top of the process section.
    const [lane, start, first, last] = uniforms.uTrail.value.toArray();
    expect([lane, start]).toEqual([1260, 1360 - 2900]);
    expect(first).toBeCloseTo((1260 - 937.5) / 2);
    expect(last).toBe(3824 - 3600);
    expect(leg(3600)).toEqual([3, 3, 0]);
    expect(leg(1020)).toEqual([2, 7, 0]);
  });

  it('counts from the section while the place of the sign is still closed', () => {
    // Before the FX runs the sign's box is hidden and measures 0 (Services.astro).
    const rect = (top: number) => () => ({
      left: 0,
      top,
      right: 0,
      bottom: top,
      width: 0,
      height: 0,
    });
    vi.stubGlobal('document', {
      body: {},
      querySelector: (selector: string) =>
        /magnetic|clients|work/.test(selector)
          ? null
          : {
              getBoundingClientRect: rect(0),
              closest: () => ({
                getBoundingClientRect: rect(selector.includes('hero') ? 0 : 4000),
              }),
            },
      querySelectorAll: () => [],
    });
    const { uniforms, update } = createOrbit(pointer);
    update(frame, viewport, 0, 0);
    expect([uniforms.uFrom.value, uniforms.uMix.value]).toEqual([0, 0]);
  });
});

describe('Home background intensity', () => {
  function scene() {
    let scroll = 0;
    const anchor = (start: number) => {
      const rect = () => ({
        top: start - scroll,
        bottom: start + 800 - scroll,
        left: 0,
        width: 500,
        height: 800,
      });
      return { getBoundingClientRect: rect, closest: () => ({ getBoundingClientRect: rect }) };
    };
    const doc = {
      body: {},
      querySelector: (selector: string) => {
        if (selector.includes('hero')) return anchor(0);
        if (selector.includes('services')) return anchor(800);
        if (selector.includes('process')) return anchor(4000);
        return null;
      },
      querySelectorAll: () => [],
    };
    vi.stubGlobal('document', doc);
    const orbit = createOrbit(pointer);
    return (offset: number, width = 1280, delta = 1) => {
      scroll = offset;
      orbit.update({ ...frame, delta }, { ...viewport, width }, 0, 0);
      return orbit.intensity();
    };
  }

  it('fades at the same rate at 30, 60 and 120 FPS without advancing on pause', () => {
    const values = [30, 60, 120].map((fps) => {
      const sample = scene();
      const start = sample(800);
      expect(sample(2400, 1280, 0)).toBe(start);
      let current = start;
      for (let i = 0; i < fps / 5; i++) {
        const next = sample(2400, 1280, 1 / fps);
        expect(next).toBeLessThan(current);
        expect(next).toBeGreaterThan(0.3);
        current = next;
      }
      return current;
    });
    for (const value of values) expect(value).toBeCloseTo(values[0] ?? 0, 8);
  });

  it('protects the reading sections and recovers in either direction', () => {
    const sample = scene();
    const hero = sample(0);
    const services = sample(800);
    const reading = sample(1600);
    expect(hero).toBeCloseTo(0.75);
    expect(services).toBeCloseTo(0.65);
    expect(reading).toBeCloseTo(0.3);
    expect(sample(2400)).toBeCloseTo(reading);
    expect(sample(3200)).toBeCloseTo(reading);
    expect(sample(4000)).toBeGreaterThan(reading);
    expect(sample(0)).toBeCloseTo(hero);
    expect(sample(0, 375)).toBeCloseTo(0.6);
    // Any other page: no particles at rest (P5.UP.15).
    vi.stubGlobal('document', { body: {}, querySelector: () => null, querySelectorAll: () => [] });
    expect(sample(0)).toBe(0);
  });
});

describe('orbit frame cost and navigation', () => {
  it('reads moving logos and process markers only when their shape needs them', () => {
    let y = 0;
    const box = (top: number) => () => ({ left: 0, top: top - y, width: 100, height: 100 });
    const logo = vi.fn(box(1000));
    const marker = vi.fn(box(3000));
    const offsets: Record<string, number> = {
      hero: 0,
      clients: 1000,
      services: 2000,
      process: 3000,
    };
    vi.stubGlobal('document', {
      body: {},
      querySelector(selector: string) {
        const top = offsets[/data-orbit="(\w+)"/.exec(selector)?.[1] ?? ''];
        if (top === undefined) return null;
        return {
          closest: () => ({ getBoundingClientRect: box(top) }),
          getBoundingClientRect: box(top),
          querySelectorAll: () => [
            { getBoundingClientRect: logo, firstElementChild: { getBoundingClientRect: box(top) } },
          ],
        };
      },
      querySelectorAll: (selector: string) =>
        selector.includes('process')
          ? Array.from({ length: 5 }, () => ({ getBoundingClientRect: marker }))
          : [],
    });
    const orbit = createOrbit(pointer);
    const draw = () => orbit.update(frame, viewport, 0, 0);
    draw();
    expect(logo).not.toHaveBeenCalled();
    expect(marker).not.toHaveBeenCalled();
    y = 1000;
    draw();
    expect(logo).toHaveBeenCalledOnce();
    y = 3000;
    draw();
    expect(marker).toHaveBeenCalledTimes(5);
    y = 0;
    draw();
    expect(logo).toHaveBeenCalledOnce();
    expect(marker).toHaveBeenCalledTimes(5);
  });

  it('releases the logo texture when leaving a case study for a page without a logo', () => {
    const doc = { body: {}, querySelector: () => null, querySelectorAll: () => [] };
    vi.stubGlobal('document', doc);
    const orbit = createOrbit(pointer);
    const texture = new DataTexture();
    const dispose = vi.spyOn(texture, 'dispose');
    orbit.uniforms.uLogo.value = texture;
    doc.body = {};
    orbit.update(frame, viewport, 0, 0);
    expect(dispose).toHaveBeenCalledOnce();
    expect(orbit.uniforms.uLogo.value).toBeNull();
    orbit.dispose();
    expect(dispose).toHaveBeenCalledOnce();
  });
});
