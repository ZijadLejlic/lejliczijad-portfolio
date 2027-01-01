import { describe, expect, it } from 'vitest';

import { FACE_INTRO, createFaceIntro, easeOutQuad, parseIntroOverride } from '@/fx/face/intro';

// Intro of the hero head (P1.FACE.06): timing and the override. The flight itself is
// in the shaders; tests/e2e/fx-face-intro.spec.ts checks it in a browser.

describe('timing', () => {
  it('lasts at most 2.5 s (prd.md P1.FACE.06)', () => {
    expect(FACE_INTRO.DURATION_S).toBeLessThanOrEqual(2.5);
  });

  it('starts quickly and ends softly, from 0 to 1', () => {
    expect(easeOutQuad(0)).toBe(0);
    expect(easeOutQuad(1)).toBe(1);
    expect(easeOutQuad(0.1)).toBeGreaterThan(0.15);
    expect(1 - easeOutQuad(0.9)).toBeLessThan(0.02);
    expect(easeOutQuad(-1)).toBe(0);
    expect(easeOutQuad(2)).toBe(1);
  });
});

describe('parseIntroOverride', () => {
  it('reads ?intro=on|off and ignores the rest', () => {
    expect(parseIntroOverride('?intro=on')).toBe('on');
    expect(parseIntroOverride('?fx=debug&intro=off')).toBe('off');
    expect(parseIntroOverride('?intro=1')).toBeNull();
    expect(parseIntroOverride('')).toBeNull();
  });
});

describe('createFaceIntro', () => {
  it('waits for the head to be on screen', () => {
    const intro = createFaceIntro();
    intro.step(1);
    expect(intro.phase).toBe('pending');
    expect(intro.progress).toBe(0);
  });

  it('plays once per controller and ends formed', () => {
    const intro = createFaceIntro();
    intro.begin();
    expect(intro.phase).toBe('playing');
    intro.step(FACE_INTRO.DURATION_S / 2);
    expect(intro.progress).toBeCloseTo(0.5);
    intro.begin();
    expect(intro.progress).toBeCloseTo(0.5);
    intro.step(FACE_INTRO.DURATION_S);
    expect(intro.phase).toBe('done');
    expect(intro.progress).toBe(1);
  });

  it('skips straight to the formed head with ?intro=off', () => {
    const intro = createFaceIntro({ override: 'off' });
    intro.begin();
    expect(intro.phase).toBe('done');
    expect(intro.progress).toBe(1);
  });

  it('starts formed where a still of the head stands, unless ?intro=on asks for it (P5.UP.18)', () => {
    const intro = createFaceIntro();
    intro.begin(true);
    expect(intro.phase).toBe('done');
    expect(intro.progress).toBe(1);

    const forced = createFaceIntro({ override: 'on' });
    forced.begin(true);
    expect(forced.phase).toBe('playing');
  });

  it('ignores negative time', () => {
    const intro = createFaceIntro();
    intro.begin();
    intro.step(-5);
    expect(intro.progress).toBe(0);
  });
});
