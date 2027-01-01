import { describe, expect, it } from 'vitest';

import { processStepAtScroll, nextProcessStep } from '@/components/sections/process-columns';

describe('desktop Process steps', () => {
  it('spreads all five steps across the screen in both directions', () => {
    const positions = [600, 400, 240, 80, -100];
    const indices = positions.map((top) => processStepAtScroll(top, 320, 800, 5));
    expect(indices).toEqual([0, 1, 2, 3, 4]);
    expect(positions.reverse().map((top) => processStepAtScroll(top, 320, 800, 5))).toEqual([
      4, 3, 2, 1, 0,
    ]);
  });

  it('clamps at the ends and works for short viewports', () => {
    expect(processStepAtScroll(2000, 360, 300, 5)).toBe(0);
    expect(processStepAtScroll(-30, 360, 300, 5)).toBe(2);
    expect(processStepAtScroll(-2000, 360, 300, 5)).toBe(4);
  });

  it('advances one step per beat and reverses without finishing a stale sequence', () => {
    let current = 0;
    const indices = [4, 4, 4, 0, 0, 0, 0].map((target) => {
      current = nextProcessStep(current, target);
      return current;
    });
    expect(indices).toEqual([1, 2, 3, 2, 1, 0, 0]);
  });
});
