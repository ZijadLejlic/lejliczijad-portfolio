import { describe, expect, it } from 'vitest';

import {
  FACE_INTRO,
  FACE_INTRO_STORAGE_KEY,
  createFaceIntro,
  easeOutQuad,
  parseIntroOverride,
  shouldPlayIntro,
  type IntroStorage,
} from '@/fx/face/intro';

// Intro of the hero head (P1.FACE.06): timing and the once-per-session rule. The flight itself is
// in the shaders; tests/e2e/fx-face-intro.spec.ts checks it in a browser.

function memoryStorage(initial: Record<string, string> = {}): IntroStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

const throwing: IntroStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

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

describe('shouldPlayIntro', () => {
  it('plays when the session has not seen it, and not after', () => {
    expect(shouldPlayIntro(memoryStorage(), null)).toBe(true);
    expect(shouldPlayIntro(memoryStorage({ [FACE_INTRO_STORAGE_KEY]: '1' }), null)).toBe(false);
  });

  it('follows an override either way', () => {
    expect(shouldPlayIntro(memoryStorage({ [FACE_INTRO_STORAGE_KEY]: '1' }), 'on')).toBe(true);
    expect(shouldPlayIntro(memoryStorage(), 'off')).toBe(false);
  });

  it('plays without usable storage', () => {
    expect(shouldPlayIntro(null, null)).toBe(true);
    expect(shouldPlayIntro(throwing, null)).toBe(true);
  });
});

describe('createFaceIntro', () => {
  it('waits for the head to be on screen', () => {
    const intro = createFaceIntro({ storage: memoryStorage() });
    intro.step(1);
    expect(intro.phase).toBe('pending');
    expect(intro.progress).toBe(0);
  });

  it('plays once, marks the session when it starts and ends formed', () => {
    const storage = memoryStorage();
    const intro = createFaceIntro({ storage });
    intro.begin();
    expect(intro.phase).toBe('playing');
    expect(storage.data[FACE_INTRO_STORAGE_KEY]).toBe('1');
    intro.step(FACE_INTRO.DURATION_S / 2);
    expect(intro.progress).toBeCloseTo(0.5);
    intro.begin();
    expect(intro.progress).toBeCloseTo(0.5);
    intro.step(FACE_INTRO.DURATION_S);
    expect(intro.phase).toBe('done');
    expect(intro.progress).toBe(1);
  });

  it('skips straight to the formed head when the session has seen it', () => {
    const intro = createFaceIntro({ storage: memoryStorage({ [FACE_INTRO_STORAGE_KEY]: '1' }) });
    intro.begin();
    expect(intro.phase).toBe('done');
    expect(intro.progress).toBe(1);
  });

  it('still plays when storage throws', () => {
    const intro = createFaceIntro({ storage: throwing });
    intro.begin();
    expect(intro.phase).toBe('playing');
  });

  it('ignores negative time', () => {
    const intro = createFaceIntro({ storage: memoryStorage() });
    intro.begin();
    intro.step(-5);
    expect(intro.progress).toBe(0);
  });
});
