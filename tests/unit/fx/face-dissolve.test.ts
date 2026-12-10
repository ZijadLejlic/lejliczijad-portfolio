import { describe, expect, it } from 'vitest';

import {
  FACE_DISSOLVE,
  createFaceDissolve,
  dissolvePointForm,
  heroScrollProgress,
} from '@/fx/face/dissolve';
import { dissolveSection } from '@/fx/face/hero';
import introGlsl from '@/fx/shaders/face-intro.glsl?raw';

// Scroll dissolve of the hero head (P1.FACE.09): the scroll target, its smoothing and the per-point
// window. The flight itself is in the shaders; tests/e2e/fx-face-dissolve.spec.ts checks it in a
// browser.

const FRAME = 1 / 60;

describe('heroScrollProgress', () => {
  it('is 0 while the hero top is at or below the top of the viewport', () => {
    expect(heroScrollProgress(0, 800)).toBe(0);
    expect(heroScrollProgress(120, 800)).toBe(0);
  });

  it('reaches 1 once END of the hero height has scrolled away, and stays there', () => {
    expect(heroScrollProgress(-800 * FACE_DISSOLVE.END, 800)).toBe(1);
    expect(heroScrollProgress(-5000, 800)).toBe(1);
    expect(heroScrollProgress((-800 * FACE_DISSOLVE.END) / 2, 800)).toBeCloseTo(0.5);
  });

  it('finishes before the hero has left the screen', () => {
    expect(FACE_DISSOLVE.END).toBeLessThan(1);
  });

  it('is 0 for an empty hero', () => {
    expect(heroScrollProgress(-100, 0)).toBe(0);
  });
});

describe('createFaceDissolve', () => {
  it('starts at the target, so a page loaded mid-scroll shows the right state at once', () => {
    const dissolve = createFaceDissolve();
    expect(dissolve.step(0.7, FRAME)).toBe(0.7);
  });

  it('follows a jump in the target smoothly instead of in one frame (no twitch)', () => {
    const dissolve = createFaceDissolve();
    dissolve.step(0, FRAME);
    // A wheel notch: the target jumps by 0.2 in one event.
    const first = dissolve.step(0.2, FRAME);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(0.05);
    let value = first;
    let largestStep = first;
    for (let i = 0; i < 60; i += 1) {
      const next = dissolve.step(0.2, FRAME);
      largestStep = Math.max(largestStep, next - value);
      expect(next).toBeGreaterThanOrEqual(value);
      value = next;
    }
    expect(value).toBe(0.2);
    expect(largestStep).toBeLessThan(0.05);
  });

  it('is reversible: scrolling back brings it to 0 exactly', () => {
    const dissolve = createFaceDissolve();
    dissolve.step(0, FRAME);
    for (let i = 0; i < 120; i += 1) dissolve.step(1, FRAME);
    expect(dissolve.progress).toBe(1);
    for (let i = 0; i < 120; i += 1) dissolve.step(0, FRAME);
    expect(dissolve.progress).toBe(0);
  });

  it('looks the same at 30, 60 and 144 Hz', () => {
    const at = (hz: number): number => {
      const dissolve = createFaceDissolve();
      dissolve.step(0, 1 / hz);
      for (let i = 0; i < hz / 3; i += 1) dissolve.step(1, 1 / hz);
      return dissolve.progress;
    };
    expect(at(30)).toBeCloseTo(at(144), 2);
    expect(at(60)).toBeCloseTo(at(144), 2);
  });

  it('snaps when asked (the head is off screen) and stands still with no time', () => {
    const dissolve = createFaceDissolve();
    dissolve.step(0, FRAME);
    expect(dissolve.step(1, FRAME, true)).toBe(1);
    expect(dissolve.step(0, 0)).toBe(1);
  });

  it('clamps the target to 0..1', () => {
    const dissolve = createFaceDissolve();
    expect(dissolve.step(4, FRAME)).toBe(1);
    expect(dissolve.step(-2, FRAME, true)).toBe(0);
  });
});

describe('dissolvePointForm', () => {
  it('has every point home at 0 and in the vortex at 1, wherever it sits', () => {
    for (const top of [0, 0.3, 1]) {
      for (const random of [0, 0.5, 1]) {
        expect(dissolvePointForm(0, top, random)).toBe(0);
        expect(dissolvePointForm(1, top, random)).toBe(1);
      }
    }
  });

  it('takes the bottom of the head first and the top last', () => {
    expect(dissolvePointForm(0.4, 1, 0.5)).toBeGreaterThan(dissolvePointForm(0.4, 0, 0.5));
  });

  it('never moves a point back while the dissolve grows', () => {
    let previous = 0;
    for (let d = 0; d <= 1.0001; d += 0.01) {
      const value = dissolvePointForm(d, 0.4, 0.7);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });

  it('uses the same formula in the shader', () => {
    expect(introGlsl).toContain(
      'float delay = ((1.0 - headHeightShare(p)) * (1.0 - uDissolveJitter) + random * uDissolveJitter) *',
    );
    expect(introGlsl).toContain('clamp((uDissolve - delay) / (1.0 - uDissolveStagger), 0.0, 1.0)');
  });
});

describe('dissolveSection', () => {
  it('uses the hero section around the anchor, or the anchor alone', () => {
    const section = { tagName: 'SECTION' };
    const anchor = {
      closest: (selector: string) => (selector === 'section' ? section : null),
    } as unknown as Element;
    expect(dissolveSection(anchor)).toBe(section);
    const lonely = { closest: () => null } as unknown as Element;
    expect(dissolveSection(lonely)).toBe(lonely);
  });
});
