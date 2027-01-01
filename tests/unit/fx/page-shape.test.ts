import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { PAGE_SHAPES, parsePageShape } from '@/fx/shapes/anchor';
import { PAGE_SHAPE, createPageShapeMotion, shapeScatter } from '@/fx/shapes/page-shape';
import { createOrbit } from '@/fx/vortex/orbit';

// The shapes of the pages other than Home (P5.UP.15): what a page asks for, how much of the shape is
// dust, and what the draw pass gets from it. The drawing itself is covered by
// tests/e2e/fx-page-shapes.spec.ts.

const FRAME_S = 1 / 60;

describe('parsePageShape', () => {
  it('knows its shapes and nothing else', () => {
    for (const name of PAGE_SHAPES) expect(parsePageShape(name)).toBe(name);
    for (const value of ['', 'cube', null, undefined]) expect(parsePageShape(value)).toBeNull();
  });

  it('gives the shader the same numbers', () => {
    const shader = readFileSync('src/fx/shaders/page-shapes.glsl', 'utf8');
    const names = ['head', 'windows', 'layers', 'path', 'bars', 'calendar'] as const;
    for (const name of names) {
      expect(shader).toContain(`const int ${name.toUpperCase()} = ${PAGE_SHAPES.indexOf(name)};`);
    }
    // The shader draws the logo for every number after the last drawing.
    expect(PAGE_SHAPES.indexOf('logo')).toBe(PAGE_SHAPES.indexOf('calendar') + 1);
  });
});

describe('shapeScatter', () => {
  it('goes from the finished shape to dust before the shape has left the screen', () => {
    expect(shapeScatter(0, 500)).toBe(0);
    expect(shapeScatter(100, 500)).toBeCloseTo(100 / (500 * PAGE_SHAPE.SCATTER_END), 10);
    expect(shapeScatter(500 * PAGE_SHAPE.SCATTER_END, 500)).toBe(1);
    expect(shapeScatter(5000, 500)).toBe(1);
  });

  it('stays formed for an overscroll at the top and a box without a place', () => {
    expect(shapeScatter(-80, 500)).toBe(0);
    expect(shapeScatter(100, 0)).toBe(0);
  });
});

describe('createPageShapeMotion', () => {
  const run = (
    motion: ReturnType<typeof createPageShapeMotion>,
    target: number,
    seconds: number,
  ) => {
    const seen: number[] = [];
    for (let i = 0; i < Math.round(seconds / FRAME_S); i += 1)
      seen.push(motion.step(target, FRAME_S));
    return seen;
  };

  it('forms once when the page opens', () => {
    const motion = createPageShapeMotion();
    expect(motion.scatter).toBe(1);
    const seen = run(motion, 0, PAGE_SHAPE.FORM_S + 0.1);
    expect(seen).toEqual([...seen].sort((x, y) => y - x));
    expect(seen.at(-1)).toBe(0);
  });

  it('comes apart with the scroll and forms again on the way back', () => {
    const motion = createPageShapeMotion();
    run(motion, 0, 2);
    const down = run(motion, 1, 1.5);
    expect(down[0]).toBeLessThan(0.3);
    expect(down.at(-1)).toBe(1);
    expect(run(motion, 0, 1.5).at(-1)).toBe(0);
  });

  it('never flashes the shape on a page opened halfway down', () => {
    const motion = createPageShapeMotion();
    for (const value of run(motion, 1, 3)) expect(value).toBe(1);
  });

  it('starts over on the next page', () => {
    const motion = createPageShapeMotion();
    run(motion, 0, 2);
    motion.reset();
    expect(motion.scatter).toBe(1);
  });
});

describe('orbit on the other pages', () => {
  const viewport = { width: 1280, height: 800 };
  const pointer = { present: false, ndcX: 0, ndcY: 0 };
  const frame = { delta: FRAME_S, time: 1, frame: 1 };

  /** A page that is not Home, with this value in `data-fx-shape` (null: no box). */
  function page(shape: string | null) {
    const view = { scrollY: 0 };
    const box = () => {
      const top = 100 - view.scrollY;
      return { left: 700, top, bottom: top + 400, width: 500, height: 400 };
    };
    const anchor = {
      getAttribute: () => shape,
      getBoundingClientRect: box,
      querySelector: () => null,
    };
    vi.stubGlobal('document', {
      body: {},
      querySelector: (selector: string) =>
        shape !== null && selector === '[data-fx-shape]' ? anchor : null,
      querySelectorAll: () => [],
    });
    vi.stubGlobal('window', view);
    const orbit = createOrbit(pointer);
    const run = (seconds: number, attract = 0, use?: () => boolean) => {
      for (let i = 0; i < Math.round(seconds / FRAME_S); i += 1) {
        orbit.update(frame, viewport, 0, attract, use);
      }
    };
    return { ...orbit, run, view };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('draws the shape in its box and nothing once it is scrolled away', () => {
    const { uniforms, intensity, run, view } = page('windows');
    run(2);
    expect(uniforms.uOrbit.value).toBe(1);
    expect(uniforms.uFrom.value).toBe(PAGE_SHAPES.indexOf('windows'));
    expect(uniforms.uFrames.value[0]?.toArray()).toEqual([950, 300, 500, 400]);
    expect(uniforms.uScatter.value).toBe(0);
    expect(intensity()).toBeGreaterThan(0);
    view.scrollY = 600;
    run(2);
    expect(uniforms.uScatter.value).toBe(1);
    expect(intensity()).toBe(0);
  });

  it.each([null, 'cube'])('has no particles at rest without a shape (%s)', (shape) => {
    const { uniforms, intensity, run } = page(shape);
    run(0.1);
    expect(uniforms.uOrbit.value).toBe(0);
    expect(intensity()).toBe(0);
    // Nor during a page transition: the plain vortex never shows (P6.REF.27).
    for (const attract of [0.25, 0.5, 1]) {
      run(0.1, attract);
      expect(intensity()).toBe(0);
    }
  });

  it('fades where it is during a page transition instead of turning into the vortex', () => {
    const { uniforms, intensity, run } = page('windows');
    run(2);
    const rest = intensity();
    run(0.1, 0.5);
    expect(uniforms.uOrbit.value).toBe(1);
    expect(intensity()).toBeCloseTo(rest / 2, 10);
    run(0.1, 1);
    expect(uniforms.uOrbit.value).toBe(1);
    expect(intensity()).toBe(0);
  });

  it('keeps the whole vortex where the text shields are measured', () => {
    const { uniforms, intensity, run } = page('vortex');
    run(0.1);
    expect(uniforms.uOrbit.value).toBe(0);
    expect(intensity()).toBe(1);
  });

  it('does not draw a logo before it has been read', () => {
    const { uniforms, intensity, run } = page('logo');
    run(1);
    expect(uniforms.uOrbit.value).toBe(0);
    expect(intensity()).toBe(0);
  });

  it('moves less and slower on the low tier', () => {
    const live = page('windows');
    live.run(1);
    const calm = page('windows');
    calm.setCalm(true);
    calm.run(1);
    expect(live.uniforms.uCalm.value).toBe(0);
    expect(calm.uniforms.uCalm.value).toBe(1);
    expect(calm.uniforms.uOrbitTime.value).toBeLessThan(live.uniforms.uOrbitTime.value / 2);
  });

  it('waits in the dark for its program, then forms from the start', () => {
    const { uniforms, intensity, run } = page('windows');
    run(3, 0, () => false);
    expect(uniforms.uOrbit.value).toBe(0);
    expect(intensity()).toBe(0);
    run(FRAME_S);
    expect(uniforms.uOrbit.value).toBe(1);
    expect(uniforms.uScatter.value).toBeGreaterThan(0.9);
  });
});
