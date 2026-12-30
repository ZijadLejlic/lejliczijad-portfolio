import { describe, expect, it } from 'vitest';

import controllerSource from '@/lib/motion-controller.ts?raw';
import {
  REVEAL_ATTRIBUTE,
  REVEAL_DURATION_S,
  REVEAL_END,
  REVEAL_START,
  REVEAL_KINDS,
  REVEAL_MAX_S,
  REVEAL_STAGGER_S,
  SCROLL_OUT_ATTRIBUTE,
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

  it('starts at the viewport edge and caps the full sequence at 400 ms', () => {
    expect(REVEAL_START).toBe('clamp(top bottom)');
    expect(REVEAL_END).toBe('clamp(top 85%)');
    expect(REVEAL_DURATION_S + REVEAL_STAGGER_S).toBeLessThanOrEqual(0.4);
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
