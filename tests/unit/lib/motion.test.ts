import { describe, expect, it } from 'vitest';

import controllerSource from '@/lib/motion-controller.ts?raw';
import {
  REVEAL_ATTRIBUTE,
  REVEAL_DURATION_S,
  REVEAL_JUMP_LINE,
  REVEAL_START,
  REVEAL_KINDS,
  REVEAL_MAX_S,
  REVEAL_STAGGER_S,
  SCROLL_OUT_ATTRIBUTE,
  isScrollJump,
  parseReveal,
  revealAttributes,
  scrollOutAttributes,
  startsBelowFold,
} from '@/lib/motion';

// P1.HOME.11: the attribute contract and the rules that keep content visible.
describe('reveal attributes', () => {
  it('default to a fade and accept every kind', () => {
    expect(revealAttributes()).toEqual({ [REVEAL_ATTRIBUTE]: 'fade' });
    for (const kind of REVEAL_KINDS) {
      expect(revealAttributes(kind)).toEqual({ [REVEAL_ATTRIBUTE]: kind });
    }
    expect(scrollOutAttributes()).toEqual({ [SCROLL_OUT_ATTRIBUTE]: '' });
  });

  it('parse an empty value as fade and an unknown one as no animation', () => {
    expect(parseReveal(null)).toBeNull();
    expect(parseReveal('')).toBe('fade');
    expect(parseReveal('words')).toBe('words');
    expect(parseReveal('stagger')).toBe('stagger');
    expect(parseReveal('spin')).toBeNull();
  });
});

describe('reveal rules', () => {
  it('never hide content for longer than prd.md §6.5 allows', () => {
    expect(REVEAL_DURATION_S + REVEAL_STAGGER_S).toBeLessThanOrEqual(REVEAL_MAX_S);
    expect(REVEAL_MAX_S).toBeLessThanOrEqual(0.6);
  });

  it('starts inside the screen, where it is seen, and caps the full sequence at 400 ms', () => {
    expect(REVEAL_START).toBe('clamp(top 88%)');
    expect(REVEAL_DURATION_S + REVEAL_STAGGER_S).toBeLessThanOrEqual(0.4);
  });

  it('skips the animation only after a scroll jump', () => {
    expect(isScrollJump(880, 1000)).toBe(false);
    // One frame of a fast wheel or flick past the start line is still normal scrolling.
    expect(isScrollJump(700, 1000)).toBe(false);
    expect(isScrollJump(1000 * REVEAL_JUMP_LINE, 1000)).toBe(false);
    expect(isScrollJump(500, 1000)).toBe(true);
    expect(isScrollJump(-2000, 1000)).toBe(true);
  });

  it('only hide what starts below the first screen', () => {
    expect(startsBelowFold(0, 800)).toBe(false);
    expect(startsBelowFold(799, 800)).toBe(false);
    expect(startsBelowFold(800, 800)).toBe(true);
    expect(startsBelowFold(2400, 800)).toBe(true);
  });

  it('keep GSAP out of the initial bundle: the controller only imports it dynamically', () => {
    expect(controllerSource).not.toMatch(/^import[^;]*['"]gsap/m);
    expect(controllerSource).not.toMatch(/^import[^;]*motion-gsap/m);
    expect(controllerSource).toContain("import('./motion-gsap')");
  });
});
