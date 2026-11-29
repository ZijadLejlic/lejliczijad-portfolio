import { describe, expect, it } from 'vitest';

import {
  FOLLOW_SPRING,
  MAGNETIC_MAX_OFFSET,
  MAGNETIC_STRENGTH,
  RELEASE_SPRING,
  createMagneticField,
  isAtRest,
  isMagneticEnabled,
  pullOffset,
  stepSpring,
  type Box,
  type MagneticTarget,
  type Point,
  type SpringParams,
  type SpringState,
} from '@/fx/cursor/magnetic';

const BOX: Box = { left: 100, top: 100, width: 200, height: 48 };
const CENTER: Point = { x: 200, y: 124 };

describe('pullOffset', () => {
  it('is zero with the pointer at the center', () => {
    expect(pullOffset(CENTER, BOX)).toEqual({ x: 0, y: 0 });
  });

  it('follows a fraction of the distance toward the pointer', () => {
    const offset = pullOffset({ x: CENTER.x + 20, y: CENTER.y - 10 }, BOX);
    expect(offset.x).toBeCloseTo(20 * MAGNETIC_STRENGTH);
    expect(offset.y).toBeCloseTo(-10 * MAGNETIC_STRENGTH);
  });

  it('caps the pull length at the maximum, keeping the direction', () => {
    const offset = pullOffset({ x: CENTER.x + 400, y: CENTER.y + 300 }, BOX);
    expect(Math.hypot(offset.x, offset.y)).toBeCloseTo(MAGNETIC_MAX_OFFSET);
    // 4:3 direction survives the cap.
    expect(offset.x / offset.y).toBeCloseTo(4 / 3);
  });

  it('never exceeds the cap inside a very large element', () => {
    const huge: Box = { left: 0, top: 0, width: 2000, height: 1000 };
    const offset = pullOffset({ x: 2000, y: 1000 }, huge);
    expect(Math.hypot(offset.x, offset.y)).toBeLessThanOrEqual(MAGNETIC_MAX_OFFSET + 1e-9);
  });
});

describe('isMagneticEnabled', () => {
  it('needs a fine hovering pointer and no reduced motion', () => {
    expect(isMagneticEnabled({ hoverFine: true, reducedMotion: false })).toBe(true);
    expect(isMagneticEnabled({ hoverFine: false, reducedMotion: false })).toBe(false);
    expect(isMagneticEnabled({ hoverFine: true, reducedMotion: true })).toBe(false);
  });
});

describe('stepSpring', () => {
  function run(state: SpringState, target: Point, spring: SpringParams, seconds: number) {
    const samples: number[] = [];
    for (let t = 0; t < seconds; t += 1 / 60) {
      stepSpring(state, target, spring, 1 / 60);
      samples.push(state.x);
    }
    return samples;
  }

  it('settles on the target without a big overshoot while following', () => {
    const state: SpringState = { x: 0, y: 0, vx: 0, vy: 0 };
    const samples = run(state, { x: 10, y: 0 }, FOLLOW_SPRING, 2);
    expect(state.x).toBeCloseTo(10, 1);
    expect(Math.max(...samples)).toBeLessThan(10 * 1.05);
  });

  it('overshoots past the origin when released, then comes to rest there', () => {
    const state: SpringState = { x: 12, y: 0, vx: 0, vy: 0 };
    const samples = run(state, { x: 0, y: 0 }, RELEASE_SPRING, 4);
    expect(Math.min(...samples)).toBeLessThan(-1); // elastic: crosses zero
    expect(isAtRest(state, { x: 0, y: 0 })).toBe(true);
  });

  it('slows a very long frame down instead of exploding', () => {
    const state: SpringState = { x: 0, y: 0, vx: 0, vy: 0 };
    stepSpring(state, { x: 12, y: 0 }, FOLLOW_SPRING, 30);
    expect(Number.isFinite(state.x)).toBe(true);
    expect(Math.abs(state.x)).toBeLessThan(40);
  });

  it('ignores a negative step', () => {
    const state: SpringState = { x: 3, y: 0, vx: 0, vy: 0 };
    stepSpring(state, { x: 0, y: 0 }, FOLLOW_SPRING, -1);
    expect(state).toEqual({ x: 3, y: 0, vx: 0, vy: 0 });
  });
});

// The field runs on a fake clock and fake targets, so no DOM is needed.
interface FakeTarget extends MagneticTarget {
  offsets: Array<Point | null>;
  box: Box;
  usable: boolean;
}

function fakeTarget(box: Box = BOX): FakeTarget {
  const target: FakeTarget = {
    offsets: [],
    box,
    usable: true,
    measure: () => target.box,
    apply: (offset) => {
      target.offsets.push(offset);
    },
    isUsable: () => target.usable,
  };
  return target;
}

function fakeField() {
  let nextHandle = 1;
  let pending: { handle: number; callback: (timestamp: number) => void } | null = null;
  let now = 0;
  let requests = 0;
  const field = createMagneticField({
    requestFrame: (callback) => {
      requests += 1;
      pending = { handle: nextHandle++, callback };
      return pending.handle;
    },
    cancelFrame: (handle) => {
      if (pending?.handle === handle) pending = null;
    },
  });
  return {
    field,
    requests: () => requests,
    pending: () => pending !== null,
    /** Runs `frames` frames of `stepMs`; stops early when the field stops asking for frames. */
    advance(frames: number, stepMs = 16) {
      for (let i = 0; i < frames && pending; i += 1) {
        const { callback } = pending;
        pending = null;
        now += stepMs;
        callback(now);
      }
    },
  };
}

function lastOffset(target: FakeTarget): Point | null | undefined {
  return target.offsets[target.offsets.length - 1];
}

describe('createMagneticField', () => {
  it('schedules nothing until something is hovered', () => {
    const { field, pending } = fakeField();
    expect(pending()).toBe(false);
    field.release();
    expect(pending()).toBe(false);
  });

  it('pulls the hovered target toward the pointer', () => {
    const { field, advance } = fakeField();
    const target = fakeTarget();
    field.hover(target, { x: CENTER.x + 30, y: CENTER.y });
    advance(120);
    const offset = lastOffset(target);
    expect(offset).not.toBeNull();
    expect(offset?.x).toBeCloseTo(30 * MAGNETIC_STRENGTH, 0);
    expect(offset?.y).toBeCloseTo(0, 0);
  });

  it('keeps the element in place: only the offset passed to apply changes', () => {
    const { field, advance } = fakeField();
    const target = fakeTarget();
    field.hover(target, { x: CENTER.x + 400, y: CENTER.y });
    advance(120);
    expect(target.box).toEqual(BOX);
    for (const offset of target.offsets) {
      if (offset) expect(Math.hypot(offset.x, offset.y)).toBeLessThan(MAGNETIC_MAX_OFFSET * 1.5);
    }
  });

  it('returns to the original place, clears the transform and stops asking for frames', () => {
    const { field, advance, pending } = fakeField();
    const target = fakeTarget();
    field.hover(target, { x: CENTER.x + 30, y: CENTER.y });
    advance(60);
    expect(lastOffset(target)).not.toBeNull();

    field.release();
    advance(600);

    expect(lastOffset(target)).toBeNull(); // transform removed, not left at 0.00px
    expect(pending()).toBe(false);
    expect(field.running).toBe(false);
    expect(field.active).toBeNull();
  });

  it('releases a target whose element moved out from under a still pointer (scroll)', () => {
    const { field, advance } = fakeField();
    const target = fakeTarget();
    field.hover(target, { x: CENTER.x + 30, y: CENTER.y });
    advance(30);
    target.box = { ...BOX, top: BOX.top + 500 }; // scrolled away, no pointer event fired
    advance(600);
    expect(field.active).toBeNull();
    expect(lastOffset(target)).toBeNull();
  });

  it('hands over cleanly when the pointer moves to another target', () => {
    const { field, advance } = fakeField();
    const first = fakeTarget();
    const second = fakeTarget({ left: 400, top: 100, width: 100, height: 48 });
    field.hover(first, { x: CENTER.x + 30, y: CENTER.y });
    advance(30);
    field.hover(second, { x: 460, y: 124 });
    advance(600);
    expect(field.active).toBe(second);
    expect(lastOffset(first)).toBeNull(); // first one sprang back and was cleared
    expect(lastOffset(second)).not.toBeNull();
  });

  it('drops a target that became unusable (removed from the page, disabled)', () => {
    const { field, advance, pending } = fakeField();
    const target = fakeTarget();
    field.hover(target, { x: CENTER.x + 30, y: CENTER.y });
    advance(10);
    target.usable = false;
    advance(2);
    expect(lastOffset(target)).toBeNull();
    expect(pending()).toBe(false);
  });

  it('does not start on an unusable target', () => {
    const { field, pending } = fakeField();
    const target = fakeTarget();
    target.usable = false;
    field.hover(target, CENTER);
    expect(pending()).toBe(false);
    expect(field.active).toBeNull();
  });

  it('settle() snaps everything to rest at once and cancels the frame', () => {
    const { field, advance, pending } = fakeField();
    const target = fakeTarget();
    field.hover(target, { x: CENTER.x + 30, y: CENTER.y });
    advance(20);
    field.settle();
    expect(lastOffset(target)).toBeNull();
    expect(pending()).toBe(false);
    expect(field.active).toBeNull();
  });

  it('survives a long pause between frames (hidden tab) without a jump', () => {
    const { field, advance } = fakeField();
    const target = fakeTarget();
    field.hover(target, { x: CENTER.x + 30, y: CENTER.y });
    advance(5);
    advance(1, 10_000); // one frame after a 10 s gap; the integration step is clamped
    const offset = lastOffset(target);
    expect(Math.abs(offset?.x ?? 0)).toBeLessThan(MAGNETIC_MAX_OFFSET * 1.5);
  });
});
