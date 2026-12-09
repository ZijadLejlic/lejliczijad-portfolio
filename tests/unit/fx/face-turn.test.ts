import { describe, expect, it } from 'vitest';

import {
  FACE_TURN,
  autoTarget,
  createFaceTurn,
  pointerTarget,
  stepSpring,
  type SpringAxis,
} from '@/fx/face/turn';

// Head turn (P1.FACE.07): the mouse sets a target angle, a damped spring follows it.
const DEG = Math.PI / 180;
const FRAME = 1 / 60;

function run(axis: SpringAxis, target: number, seconds: number, frame = FRAME): SpringAxis[] {
  const path: SpringAxis[] = [];
  let current = axis;
  const frames = Math.round(seconds / frame);
  for (let i = 0; i < frames; i += 1) {
    current = stepSpring(current, target, frame);
    path.push(current);
  }
  return path;
}

describe('stepSpring', () => {
  it('does nothing for a zero or negative delta', () => {
    const axis = { value: 0.3, velocity: 1 };
    expect(stepSpring(axis, 1, 0)).toBe(axis);
    expect(stepSpring(axis, 1, -0.1)).toBe(axis);
  });

  it('settles on the target within a second', () => {
    const path = run({ value: 0, velocity: 0 }, 1, 1);
    const last = path.at(-1);
    expect(last?.value).toBeCloseTo(1, 2);
    expect(Math.abs(last?.velocity ?? 1)).toBeLessThan(0.05);
  });

  it('overshoots only a little (slightly underdamped)', () => {
    const peak = Math.max(...run({ value: 0, velocity: 0 }, 1, 2).map((a) => a.value));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.05);
  });

  it('never jumps: a step in the target moves the angle only a little in one frame', () => {
    const next = stepSpring({ value: 0, velocity: 0 }, FACE_TURN.MAX_YAW_DEG * DEG, FRAME);
    expect(next.value).toBeLessThan(0.02 * FACE_TURN.MAX_YAW_DEG * DEG);
  });

  it('is stable and the same at 30, 60 and 144 Hz', () => {
    const at = (hz: number): number =>
      run({ value: 0, velocity: 0 }, 1, 0.3, 1 / hz).at(-1)?.value ?? 0;
    expect(at(30)).toBeCloseTo(at(144), 1);
    expect(at(60)).toBeCloseTo(at(144), 2);
  });

  it('stays stable across a long frame (the loop caps delta at 0.05 s)', () => {
    const next = stepSpring({ value: 0, velocity: 0 }, 1, 0.05);
    expect(next.value).toBeGreaterThan(0);
    expect(next.value).toBeLessThan(1);
  });
});

describe('pointerTarget', () => {
  const center = { x: 500, y: 400 };

  it('is zero for a pointer on the head', () => {
    const target = pointerTarget(center, center, 800);
    expect(target.yaw).toBeCloseTo(0);
    expect(target.pitch).toBeCloseTo(0);
  });

  it('turns right for a pointer to the right and looks up for a pointer above', () => {
    const target = pointerTarget({ x: 700, y: 200 }, center, 800);
    expect(target.yaw).toBeGreaterThan(0);
    expect(target.pitch).toBeGreaterThan(0);
  });

  it('never passes ±25° yaw and ±12° pitch', () => {
    for (const pointer of [
      { x: 1e6, y: -1e6 },
      { x: -1e6, y: 1e6 },
    ]) {
      const target = pointerTarget(pointer, center, 800);
      expect(Math.abs(target.yaw)).toBeLessThanOrEqual(FACE_TURN.MAX_YAW_DEG * DEG + 1e-9);
      expect(Math.abs(target.pitch)).toBeLessThanOrEqual(FACE_TURN.MAX_PITCH_DEG * DEG + 1e-9);
      expect(Math.abs(target.yaw)).toBeGreaterThan(0.99 * FACE_TURN.MAX_YAW_DEG * DEG);
    }
  });

  it('measures in viewport heights, so a taller viewport turns less for the same px', () => {
    const small = pointerTarget({ x: 700, y: 400 }, center, 600).yaw;
    const tall = pointerTarget({ x: 700, y: 400 }, center, 1200).yaw;
    expect(small).toBeGreaterThan(tall);
  });
});

describe('autoTarget', () => {
  it('stays within the idle sway and moves slowly', () => {
    let maxStep = 0;
    let previous = autoTarget(0);
    for (let t = FRAME; t < 30; t += FRAME) {
      const next = autoTarget(t);
      expect(Math.abs(next.yaw)).toBeLessThanOrEqual(FACE_TURN.AUTO_YAW_DEG * DEG + 1e-9);
      expect(Math.abs(next.pitch)).toBeLessThanOrEqual(FACE_TURN.AUTO_PITCH_DEG * DEG + 1e-9);
      maxStep = Math.max(maxStep, Math.abs(next.yaw - previous.yaw));
      previous = next;
    }
    // About 4° a second at most: a slow drift, not a shake.
    expect(maxStep).toBeLessThan(0.1 * DEG);
  });
});

describe('createFaceTurn', () => {
  it('carries the head from the idle sway to the pointer without a jump', () => {
    const turn = createFaceTurn();
    for (let t = 0; t < 3; t += FRAME) turn.step(autoTarget(t), FRAME);
    const before = { yaw: turn.yaw, pitch: turn.pitch };
    // The mouse enters at the far right edge: the target jumps, the angle does not.
    const far = pointerTarget({ x: 2000, y: 0 }, { x: 500, y: 400 }, 800);
    const after = turn.step(far, FRAME);
    expect(Math.abs(after.yaw - before.yaw)).toBeLessThan(0.5 * DEG);
    expect(Math.abs(after.pitch - before.pitch)).toBeLessThan(0.5 * DEG);
    for (let t = 0; t < 2; t += FRAME) turn.step(far, FRAME);
    expect(turn.yaw).toBeCloseTo(far.yaw, 3);
    expect(turn.pitch).toBeCloseTo(far.pitch, 3);
  });
});
