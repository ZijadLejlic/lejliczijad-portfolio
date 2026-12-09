import { describe, expect, it } from 'vitest';

import {
  createFaceScatter,
  FACE_SCATTER,
  scatterPush,
  scatterTarget,
  type FaceScatter,
} from '@/fx/face/scatter';

const VIEWPORT_HEIGHT = 800;
const FRAME = 1 / 60;

/** Runs `seconds` of frames with the pointer given by `at(time)`; returns the amounts seen. */
function run(
  scatter: FaceScatter,
  seconds: number,
  at: (time: number) => { x: number; y: number } | null,
  delta: number = FRAME,
): number[] {
  const amounts: number[] = [];
  for (let t = 0; t < seconds; t += delta) {
    amounts.push(scatter.step({ pointer: at(t), delta, viewportHeight: VIEWPORT_HEIGHT }).amount);
  }
  return amounts;
}

/** A pointer sweeping left and right at about 1.5 viewport heights per second. */
const sweeping = (t: number): { x: number; y: number } => ({
  x: 600 + 200 * Math.sin(t * 6),
  y: 300,
});

describe('scatterTarget', () => {
  it('rests at the idle amount and reaches 1 at full motion', () => {
    expect(scatterTarget(0)).toBe(FACE_SCATTER.IDLE_AMOUNT);
    expect(scatterTarget(1)).toBe(1);
    expect(scatterTarget(5)).toBe(1);
    expect(scatterTarget(-1)).toBe(FACE_SCATTER.IDLE_AMOUNT);
  });
});

describe('scatterPush', () => {
  const radius = 100;
  const push = FACE_SCATTER.PUSH * radius;

  it('pushes hardest at the centre and not at all from the radius on', () => {
    expect(scatterPush(0, radius, push, 1)).toBeCloseTo(push);
    expect(scatterPush(radius, radius, push, 1)).toBe(0);
    expect(scatterPush(radius * 2, radius, push, 1)).toBe(0);
    expect(scatterPush(50, radius, push, 0)).toBe(0);
    expect(scatterPush(50, 0, push, 1)).toBe(0);
  });

  it('never reorders points, even at the largest overshoot of the amount', () => {
    for (const amount of [0.3, 1, FACE_SCATTER.MAX_AMOUNT]) {
      let previous = -Infinity;
      for (let d = 0; d <= radius * 1.2; d += 0.5) {
        const moved = d + scatterPush(d, radius, push, amount);
        expect(moved).toBeGreaterThanOrEqual(previous);
        previous = moved;
      }
    }
  });

  it('pulls inwards on the overshoot without crossing the centre', () => {
    let previous = -Infinity;
    for (let d = 0; d <= radius; d += 0.5) {
      const moved = d + scatterPush(d, radius, push, FACE_SCATTER.MIN_AMOUNT);
      expect(moved).toBeGreaterThanOrEqual(0);
      expect(moved).toBeLessThanOrEqual(d);
      expect(moved).toBeGreaterThanOrEqual(previous);
      previous = moved;
    }
  });
});

describe('createFaceScatter', () => {
  it('does nothing without a pointer', () => {
    const scatter = createFaceScatter();
    expect(Math.max(...run(scatter, 1, () => null))).toBe(0);
  });

  it('keeps a small hole under a resting mouse', () => {
    const scatter = createFaceScatter();
    run(scatter, 3, () => ({ x: 500, y: 300 }));
    expect(scatter.field.amount).toBeCloseTo(FACE_SCATTER.IDLE_AMOUNT, 2);
    expect(scatter.field.x).toBe(500);
    expect(scatter.field.y).toBe(300);
  });

  it('scatters harder while the mouse moves, then springs back to the idle hole', () => {
    const scatter = createFaceScatter();
    const moving = run(scatter, 1, sweeping);
    expect(Math.max(...moving)).toBeGreaterThan(0.7);
    const resting = run(scatter, 3, () => ({ x: 600, y: 300 }));
    // The motion boost fades, so the points settle back within about two seconds.
    expect(resting[Math.round(2 / FRAME)]).toBeLessThan(FACE_SCATTER.IDLE_AMOUNT + 0.05);
    expect(resting.at(-1)).toBeCloseTo(FACE_SCATTER.IDLE_AMOUNT, 2);
  });

  it('springs back past zero when the mouse leaves, then rests at exactly zero', () => {
    const scatter = createFaceScatter();
    run(scatter, 1, sweeping);
    const leaving = run(scatter, 3, () => null);
    expect(Math.min(...leaving)).toBeLessThan(0);
    expect(Math.min(...leaving)).toBeGreaterThanOrEqual(FACE_SCATTER.MIN_AMOUNT);
    expect(leaving.at(-1)).toBe(0);
  });

  it('never jumps: the amount changes by a small step from frame to frame', () => {
    const scatter = createFaceScatter();
    const amounts = [
      ...run(scatter, 1, sweeping),
      ...run(scatter, 1, () => null),
      ...run(scatter, 1, sweeping),
    ];
    for (let i = 1; i < amounts.length; i += 1) {
      expect(Math.abs((amounts[i] ?? 0) - (amounts[i - 1] ?? 0))).toBeLessThan(0.1);
    }
  });

  it('follows the cursor with a short lag', () => {
    const scatter = createFaceScatter();
    run(scatter, 1, () => ({ x: 100, y: 100 }));
    scatter.step({ pointer: { x: 300, y: 100 }, delta: FRAME, viewportHeight: VIEWPORT_HEIGHT });
    expect(scatter.field.x).toBeGreaterThan(100);
    expect(scatter.field.x).toBeLessThan(300);
    run(scatter, 0.5, () => ({ x: 300, y: 100 }));
    expect(scatter.field.x).toBeCloseTo(300, 0);
  });

  it('starts at the pointer when it comes back, instead of sliding from where it left', () => {
    const scatter = createFaceScatter();
    run(scatter, 1, () => ({ x: 100, y: 100 }));
    run(scatter, 4, () => null);
    expect(scatter.field.amount).toBe(0);
    scatter.step({ pointer: { x: 900, y: 500 }, delta: FRAME, viewportHeight: VIEWPORT_HEIGHT });
    expect(scatter.field.x).toBe(900);
    expect(scatter.field.y).toBe(500);
  });

  it('looks the same at 30 and 144 frames a second', () => {
    const at60 = createFaceScatter();
    const at144 = createFaceScatter();
    const at30 = createFaceScatter();
    const a = run(at60, 0.5, () => ({ x: 500, y: 300 }), 1 / 60).at(-1) ?? 0;
    const b = run(at144, 0.5, () => ({ x: 500, y: 300 }), 1 / 144).at(-1) ?? 0;
    const c = run(at30, 0.5, () => ({ x: 500, y: 300 }), 1 / 30).at(-1) ?? 0;
    expect(Math.abs(a - b)).toBeLessThan(0.02);
    expect(Math.abs(a - c)).toBeLessThan(0.02);
  });

  it('ignores an empty frame', () => {
    const scatter = createFaceScatter();
    run(scatter, 1, sweeping);
    const before = scatter.field.amount;
    scatter.step({ pointer: null, delta: 0, viewportHeight: VIEWPORT_HEIGHT });
    expect(scatter.field.amount).toBe(before);
  });
});

describe('scatter limits', () => {
  it('keeps the largest push under half the radius, so the ring never folds', () => {
    expect(FACE_SCATTER.PUSH * FACE_SCATTER.MAX_AMOUNT).toBeLessThanOrEqual(0.5);
    expect(FACE_SCATTER.MIN_AMOUNT).toBeGreaterThan(-1);
  });

  it('stays within its limits under a wildly shaking mouse', () => {
    const scatter = createFaceScatter();
    const amounts = run(scatter, 2, (t) => ({ x: (t * 1000) % 2 < 1 ? 0 : 1200, y: 300 }));
    expect(Math.max(...amounts)).toBeLessThanOrEqual(FACE_SCATTER.MAX_AMOUNT);
    expect(Math.min(...amounts)).toBeGreaterThanOrEqual(FACE_SCATTER.MIN_AMOUNT);
  });
});
