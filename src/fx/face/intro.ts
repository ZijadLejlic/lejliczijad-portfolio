// Intro of the hero head (P1.FACE.06, tech.md §7.4). Pure, without three.js or the DOM: hero.ts
// asks it once, when the head is first on screen, whether to play, steps it every frame and hands
// its progress to the stream (stream.ts).
//
// The head forms out of the dust behind it (P1.FACE.16): the edge of the stream moves from in front
// of the nose back to the ears, so the nose stands first and the ears last. The whole intro is
// DURATION_S, under the 2.5 s of prd.md. It plays on every page load (Zijad, 2026-12-25), except
// where a still of the head already stands (the Home hero, P5.UP.18); going back to a page without a
// reload shows the head already formed.

/** Tuning of the intro. */
export const FACE_INTRO = {
  /** Seconds from the first frame on screen until the last point lands (prd.md: ≤ 2.5 s). */
  DURATION_S: 2.4,
} as const;

/** `?intro=on` replays the intro, `?intro=off` skips it (dev and tests); anything else is auto. */
export type IntroOverride = 'on' | 'off' | null;

export function parseIntroOverride(search: string): IntroOverride {
  const value = new URLSearchParams(search).get('intro');
  return value === 'on' || value === 'off' ? value : null;
}

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/**
 * Quick start, soft end (quadratic): nothing is on screen at the start, so a slow one would only
 * delay the face, while the last points settle gently.
 */
export function easeOutQuad(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x);
}

export type IntroPhase = 'pending' | 'playing' | 'done';

export interface FaceIntro {
  readonly phase: IntroPhase;
  /** 0 … 1; 1 means the head is formed (also when the intro was skipped). */
  readonly progress: number;
  /**
   * Called once, on the first frame the head is on screen: plays the intro unless `?intro=off` or
   * `formed` (a still of the head is showing) skips it; `?intro=on` always plays it. Later calls
   * do nothing.
   */
  begin: (formed?: boolean) => void;
  /** Advances a playing intro by `delta` seconds. */
  step: (delta: number) => void;
}

export interface FaceIntroOptions {
  override?: IntroOverride;
  duration?: number;
}

export function createFaceIntro(options: FaceIntroOptions = {}): FaceIntro {
  const override = options.override ?? null;
  const duration = options.duration ?? FACE_INTRO.DURATION_S;
  let phase: IntroPhase = 'pending';
  let elapsed = 0;

  return {
    get phase() {
      return phase;
    },
    get progress() {
      if (phase === 'playing') return clamp01(elapsed / duration);
      return phase === 'done' ? 1 : 0;
    },
    begin(formed = false) {
      if (phase !== 'pending') return;
      if (override === 'off' || (formed && override !== 'on') || duration <= 0) {
        phase = 'done';
        return;
      }
      phase = 'playing';
      elapsed = 0;
    },
    step(delta) {
      if (phase !== 'playing') return;
      elapsed += Math.max(delta, 0);
      if (elapsed >= duration) phase = 'done';
    },
  };
}
