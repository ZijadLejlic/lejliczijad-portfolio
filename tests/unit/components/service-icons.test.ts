import { describe, expect, it } from 'vitest';

import {
  DRAW_DURATION_MS,
  DRAW_EASING,
  drawKeyframes,
  entryDelayMs,
} from '@/components/sections/service-icons';
import { REVEAL_STAGGER_S } from '@/lib/motion';

import tokens from '@/styles/tokens.css?raw';

// Self-drawing service icons (P1.HOME.14).
describe('drawKeyframes', () => {
  it('starts with the whole stroke inside the gap and ends with it inside the dash', () => {
    const length = 18;
    const [from, to] = drawKeyframes(length);
    const [dash = 0, gap = 0] = String(from?.strokeDasharray).split(' ').map(Number);
    const start = Number(from?.strokeDashoffset);
    expect(start).toBeGreaterThan(dash);
    expect(start + length).toBeLessThan(dash + gap);
    expect(Number(to?.strokeDashoffset)).toBe(0);
    expect(dash).toBe(length);
  });
});

describe('timing', () => {
  it('spreads the rows over the same time as the list reveal', () => {
    expect(entryDelayMs(0, 6)).toBe(0);
    expect(entryDelayMs(5, 6)).toBe(REVEAL_STAGGER_S * 1000);
    expect(entryDelayMs(0, 1)).toBe(0);
  });

  it('keeps the values equal to the design tokens', () => {
    expect(tokens).toContain(`--dur-slow: ${DRAW_DURATION_MS}ms`);
    expect(tokens).toContain(`--ease-in-out: ${DRAW_EASING}`);
  });
});
