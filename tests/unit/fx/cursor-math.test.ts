import { describe, expect, it } from 'vitest';

import {
  CURSOR_STATES,
  CURSOR_STATE_LABELS,
  CURSOR_TARGET_ATTR,
  DOT_LERP,
  MAX_DELTA_S,
  RING_LERP,
  SETTLE_DISTANCE_PX,
  TEXT_ENTRY_SELECTOR,
  clampDelta,
  cursorStateFor,
  followStep,
  hasSettled,
  isCursorEnabled,
  isHoverPointer,
  isTextEntryTarget,
  parseCursorState,
  smoothingFactor,
} from '@/fx/cursor/cursor-math';

describe('smoothingFactor', () => {
  it('equals the plain lerp at 60 FPS', () => {
    expect(smoothingFactor(RING_LERP, 1 / 60)).toBeCloseTo(RING_LERP, 10);
  });

  it('is 1 for a lerp of 1 at any delta, even the first frame', () => {
    expect(smoothingFactor(DOT_LERP, 1 / 60)).toBe(1);
    expect(smoothingFactor(DOT_LERP, 0)).toBe(1);
  });

  it('is 0 without elapsed time or without a lerp', () => {
    expect(smoothingFactor(RING_LERP, 0)).toBe(0);
    expect(smoothingFactor(RING_LERP, -1)).toBe(0);
    expect(smoothingFactor(0, 1 / 60)).toBe(0);
    expect(smoothingFactor(RING_LERP, Number.NaN)).toBe(0);
  });

  it('covers the same distance over the same wall time at any frame rate', () => {
    // 6 frames at 60 Hz and 12 frames at 120 Hz are both 0.1 s.
    const remaining = (frames: number, delta: number): number =>
      (1 - smoothingFactor(RING_LERP, delta)) ** frames;
    expect(remaining(12, 1 / 120)).toBeCloseTo(remaining(6, 1 / 60), 10);
    expect(remaining(3, 1 / 30)).toBeCloseTo(remaining(6, 1 / 60), 10);
  });
});

describe('clampDelta', () => {
  it('converts milliseconds to seconds', () => {
    expect(clampDelta(16)).toBeCloseTo(0.016, 10);
  });

  it('caps a long stall at MAX_DELTA_S', () => {
    expect(clampDelta(5000)).toBe(MAX_DELTA_S);
  });

  it('turns a backwards or invalid timestamp into 0', () => {
    expect(clampDelta(-4)).toBe(0);
    expect(clampDelta(Number.NaN)).toBe(0);
  });
});

describe('followStep and hasSettled', () => {
  it('moves each axis by the factor', () => {
    expect(followStep({ x: 0, y: 100 }, { x: 10, y: 0 }, 0.5)).toEqual({ x: 5, y: 50 });
  });

  it('with a factor of 1 lands on the target', () => {
    expect(followStep({ x: 3, y: 4 }, { x: 40, y: -8 }, 1)).toEqual({ x: 40, y: -8 });
  });

  it('converges: the ring settles after a bounded number of 60 FPS frames', () => {
    let ring = { x: 0, y: 0 };
    const target = { x: 1920, y: 1080 };
    let frames = 0;
    while (!hasSettled(ring, target) && frames < 200) {
      ring = followStep(ring, target, smoothingFactor(RING_LERP, 1 / 60));
      frames += 1;
    }
    expect(hasSettled(ring, target)).toBe(true);
    expect(frames).toBeLessThan(100);
  });

  it('settles only below the threshold', () => {
    expect(hasSettled({ x: 0, y: 0 }, { x: SETTLE_DISTANCE_PX / 2, y: 0 })).toBe(true);
    expect(hasSettled({ x: 0, y: 0 }, { x: SETTLE_DISTANCE_PX * 2, y: 0 })).toBe(false);
  });
});

describe('isCursorEnabled', () => {
  it('needs a hovering fine pointer and no reduced motion', () => {
    expect(isCursorEnabled({ hoverFine: true, reducedMotion: false })).toBe(true);
    expect(isCursorEnabled({ hoverFine: false, reducedMotion: false })).toBe(false);
    expect(isCursorEnabled({ hoverFine: true, reducedMotion: true })).toBe(false);
  });
});

describe('isHoverPointer', () => {
  it('accepts mouse and pen, not touch', () => {
    expect(isHoverPointer('mouse')).toBe(true);
    expect(isHoverPointer('pen')).toBe(true);
    expect(isHoverPointer('touch')).toBe(false);
    expect(isHoverPointer('')).toBe(false);
  });
});

describe('isTextEntryTarget', () => {
  // The selector itself is covered in a real browser by tests/e2e/cursor.spec.ts; here the helper
  // is checked against a stand-in that only implements `closest`.
  const closestMatching = (matches: boolean): EventTarget =>
    ({
      closest: (selector: string) => (selector === TEXT_ENTRY_SELECTOR && matches ? {} : null),
    }) as unknown as EventTarget;

  it('is true when the target is, or is inside, a text field', () => {
    expect(isTextEntryTarget(closestMatching(true))).toBe(true);
  });

  it('is false elsewhere', () => {
    expect(isTextEntryTarget(closestMatching(false))).toBe(false);
  });

  it('is false for targets that are not elements', () => {
    expect(isTextEntryTarget(null)).toBe(false);
    expect(isTextEntryTarget({} as EventTarget)).toBe(false);
  });

  it('keeps button-like inputs out of the selector', () => {
    for (const type of ['button', 'submit', 'checkbox', 'radio']) {
      expect(TEXT_ENTRY_SELECTOR).toContain(`[type="${type}"]`);
    }
    expect(TEXT_ENTRY_SELECTOR).toContain('textarea');
    expect(TEXT_ENTRY_SELECTOR).toContain('[contenteditable]');
  });
});

describe('parseCursorState', () => {
  it('accepts exactly the four states from prd.md §6.3', () => {
    expect([...CURSOR_STATES]).toEqual(['view', 'play', 'drag', 'open']);
    for (const state of CURSOR_STATES) expect(parseCursorState(state)).toBe(state);
  });

  it('rejects anything else, including other letter case and empty values', () => {
    for (const value of ['', 'View', 'zoom', ' view', 'view ', null, undefined]) {
      expect(parseCursorState(value)).toBeNull();
    }
  });

  it('has a short label for every state', () => {
    expect(CURSOR_STATE_LABELS).toEqual({ view: 'View', play: 'Play', drag: 'Drag', open: 'Open' });
  });
});

describe('cursorStateFor', () => {
  // A stand-in that only implements `closest`: the text-entry selector never matches, and the
  // `[data-cursor]` selector resolves to the given value (or to nothing).
  const target = (cursor: string | null, textEntry = false): EventTarget =>
    ({
      closest: (selector: string) => {
        if (selector === TEXT_ENTRY_SELECTOR) return textEntry ? {} : null;
        if (selector === `[${CURSOR_TARGET_ATTR}]`) {
          return cursor === null ? null : { getAttribute: () => cursor };
        }
        return null;
      },
    }) as unknown as EventTarget;

  it('reads the state of the nearest [data-cursor] element', () => {
    expect(cursorStateFor(target('play'))).toBe('play');
    expect(cursorStateFor(target('open'))).toBe('open');
  });

  it('is null without a target element and for unknown values', () => {
    expect(cursorStateFor(target(null))).toBeNull();
    expect(cursorStateFor(target('zoom'))).toBeNull();
    expect(cursorStateFor(null)).toBeNull();
    expect(cursorStateFor({} as EventTarget)).toBeNull();
  });

  it('never gives a state inside a text field, where the system cursor stays', () => {
    expect(cursorStateFor(target('drag', true))).toBeNull();
  });
});
