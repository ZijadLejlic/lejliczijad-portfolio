import { describe, expect, it } from 'vitest';

import {
  FACE_TURN,
  autoTarget,
  createFaceTurn,
  facingCamera,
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
  const viewport = { width: 1280, height: 800 };
  const head = { x: 1075, y: 440 };

  it('looks at the viewer for a pointer on the face', () => {
    const target = pointerTarget(head, head, viewport);
    expect(target.yaw).toBeCloseTo(0);
    expect(target.pitch).toBeCloseTo(0);
  });

  it('turns towards a pointer left of the head (the headline), and right for one right of it', () => {
    expect(pointerTarget({ x: 370, y: 440 }, head, viewport).yaw).toBeLessThan(-20 * DEG);
    expect(pointerTarget({ x: 1250, y: 440 }, head, viewport).yaw).toBeGreaterThan(0);
  });

  it('looks up for a pointer above the face and down for one below it', () => {
    expect(pointerTarget({ x: 1075, y: 100 }, head, viewport).pitch).toBeGreaterThan(0);
    expect(pointerTarget({ x: 1075, y: 700 }, head, viewport).pitch).toBeLessThan(0);
  });

  it('turns in proportion: half the reach is half the turn', () => {
    const half = { x: head.x - viewport.width * FACE_TURN.REACH * 0.5, y: head.y };
    expect(pointerTarget(half, head, viewport).yaw).toBeCloseTo((-FACE_TURN.MAX_YAW_DEG / 2) * DEG);
  });

  it('never passes ±25° yaw and ±12° pitch', () => {
    for (const pointer of [
      { x: -5000, y: -5000 },
      { x: 5000, y: 5000 },
    ]) {
      const target = pointerTarget(pointer, head, viewport);
      expect(Math.abs(target.yaw)).toBeCloseTo(FACE_TURN.MAX_YAW_DEG * DEG);
      expect(Math.abs(target.pitch)).toBeCloseTo(FACE_TURN.MAX_PITCH_DEG * DEG);
    }
  });
});

describe('facingCamera', () => {
  it('is zero for a head straight in front of the camera', () => {
    const facing = facingCamera({ x: 0, y: 0 }, 6.5);
    expect(facing.yaw).toBeCloseTo(0);
    expect(facing.pitch).toBeCloseTo(0);
  });

  it('turns a head right of centre to its left, towards the camera', () => {
    // On a desktop the head sits right of centre: facing the viewer means turning about 22° left.
    const facing = facingCamera({ x: 2.6, y: 0 }, 6.5);
    expect(facing.yaw * (180 / Math.PI)).toBeCloseTo(-21.8, 0);
  });

  it('tilts a head below centre up, towards the camera', () => {
    expect(facingCamera({ x: 0, y: -1 }, 6.5).pitch).toBeGreaterThan(0);
  });
});

describe('autoTarget', () => {
  it('sways around looking at the copy, left of the viewer, and moves slowly (P1.FACE.16)', () => {
    expect(FACE_TURN.REST_YAW_DEG).toBeLessThan(0);
    let maxStep = 0;
    let previous = autoTarget(0);
    for (let t = FRAME; t < 30; t += FRAME) {
      const next = autoTarget(t);
      const sway = Math.abs(next.yaw - FACE_TURN.REST_YAW_DEG * DEG);
      expect(sway).toBeLessThanOrEqual(FACE_TURN.AUTO_YAW_DEG * DEG + 1e-9);
      expect(Math.abs(next.yaw)).toBeLessThan(FACE_TURN.MAX_YAW_DEG * DEG);
      expect(Math.abs(next.pitch)).toBeLessThanOrEqual(FACE_TURN.AUTO_PITCH_DEG * DEG + 1e-9);
      maxStep = Math.max(maxStep, Math.abs(next.yaw - previous.yaw));
      previous = next;
    }
    // About 4° a second at most: a slow drift, not a shake.
    expect(maxStep).toBeLessThan(0.1 * DEG);
  });
});

describe('createFaceTurn', () => {
  it('starts in the resting pose, the one of the still portrait (P5.UP.18)', () => {
    const turn = createFaceTurn();
    expect(turn.yaw).toBeCloseTo(FACE_TURN.REST_YAW_DEG * DEG);
    expect(turn.pitch).toBe(0);
  });

  it('carries the head from the idle sway to the pointer without a jump', () => {
    const turn = createFaceTurn();
    for (let t = 0; t < 3; t += FRAME) turn.step(autoTarget(t), FRAME);
    const before = { yaw: turn.yaw, pitch: turn.pitch };
    // The mouse enters at the far right edge: the target jumps, the angle does not.
    const far = pointerTarget(
      { x: 5000, y: -5000 },
      { x: 500, y: 400 },
      { width: 1000, height: 800 },
    );
    const after = turn.step(far, FRAME);
    // The turn is up to 40° (from the copy to the far right), so its first frame may move a degree.
    expect(Math.abs(after.yaw - before.yaw)).toBeLessThan(1 * DEG);
    expect(Math.abs(after.pitch - before.pitch)).toBeLessThan(0.5 * DEG);
    for (let t = 0; t < 2; t += FRAME) turn.step(far, FRAME);
    expect(turn.yaw).toBeCloseTo(far.yaw, 3);
    expect(turn.pitch).toBeCloseTo(far.pitch, 3);
  });
});
