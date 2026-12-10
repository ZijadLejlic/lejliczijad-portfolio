// Intro of the hero head (P1.FACE.06, tech.md §7.4). Pure, without three.js or the DOM: hero.ts
// asks it once, when the head is first on screen, whether to play, steps it every frame and hands
// its progress (uForm) to the face shaders.
//
// Every point starts at a random spot in the vortex disk and flies to its place on the face. The
// shaders (face-intro.glsl) give each point its own window inside the intro: the top of the head
// leaves first and the neck last (stagger by height, with a little per-point jitter so the front
// is not a hard line), and every point lands by the end. The whole intro is INTRO_DURATION_S, under
// the 2.5 s of prd.md. It plays once per browser session: a sessionStorage flag is set when it
// starts, so a reload or a later visit to Home in the same tab shows the head already formed.

/** Tuning of the intro. The shader reads the same values as uniforms. */
export const FACE_INTRO = {
  /** Seconds from the first frame on screen until the last point lands (prd.md: ≤ 2.5 s). */
  DURATION_S: 2.4,
  /** Share of the intro over which point start times spread; each point flies 1 − STAGGER of it. */
  STAGGER: 0.5,
  /** Share of a point's start time that is random instead of set by its height. */
  JITTER: 0.15,
  /** How far the vortex keeps turning the start spots during the intro (radians, as the swirl). */
  SPIN: 1.2,
  /** Pull towards the camera at the middle of a flight (model units), so points arc over the disk. */
  ARC: 0.25,
  /** Alpha and size of a point at the start of its flight, like a vortex grain; 1 once landed. */
  FLIGHT_ALPHA: 0.15,
  FLIGHT_SIZE: 0.45,
  /** Share of the intro over which the flying points fade in, so nothing pops up at the start. */
  FADE_IN: 0.15,
} as const;

/** sessionStorage key; any value means the intro has played in this session. */
export const FACE_INTRO_STORAGE_KEY = 'fx:face-intro';

/** `?intro=on` replays the intro, `?intro=off` skips it (dev and tests); anything else is auto. */
export type IntroOverride = 'on' | 'off' | null;

export function parseIntroOverride(search: string): IntroOverride {
  const value = new URLSearchParams(search).get('intro');
  return value === 'on' || value === 'off' ? value : null;
}

/** The part of sessionStorage the intro uses; tests pass a stub. */
export type IntroStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** sessionStorage, or null where it throws (blocked storage, some private modes). */
export function browserIntroStorage(): IntroStorage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Whether the intro plays now. Without storage it plays (once per page, since the controller only
 * asks once); a storage that throws counts as no storage.
 */
export function shouldPlayIntro(storage: IntroStorage | null, override: IntroOverride): boolean {
  if (override) return override === 'on';
  if (!storage) return true;
  try {
    return storage.getItem(FACE_INTRO_STORAGE_KEY) === null;
  } catch {
    return true;
  }
}

function markIntroSeen(storage: IntroStorage | null): void {
  try {
    storage?.setItem(FACE_INTRO_STORAGE_KEY, '1');
  } catch {
    // Full or blocked storage: the intro may play again on the next visit, which is harmless.
  }
}

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/** Smooth start and end (cubic), the same curve as face-intro.glsl. */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/**
 * A point's own progress (0..1, not eased) at intro progress `form`. `top` is 0 at the top of the
 * head and 1 at the bottom of its visible part; `random` is the point's hash (0..1). Mirrors
 * introPointForm() in face-intro.glsl.
 */
export function introPointForm(form: number, top: number, random: number): number {
  const { STAGGER, JITTER } = FACE_INTRO;
  const delay = (clamp01(top) * (1 - JITTER) + clamp01(random) * JITTER) * STAGGER;
  return clamp01((form - delay) / (1 - STAGGER));
}

export type IntroPhase = 'pending' | 'playing' | 'done';

export interface FaceIntro {
  readonly phase: IntroPhase;
  /** 0 … 1; 1 means the head is formed (also when the intro was skipped). */
  readonly progress: number;
  /**
   * Called once, on the first frame the head is on screen: plays the intro unless this session has
   * seen it (or an override says otherwise). Later calls do nothing.
   */
  begin: () => void;
  /** Advances a playing intro by `delta` seconds. */
  step: (delta: number) => void;
}

export interface FaceIntroOptions {
  storage?: IntroStorage | null;
  override?: IntroOverride;
  duration?: number;
}

export function createFaceIntro(options: FaceIntroOptions = {}): FaceIntro {
  const storage = options.storage ?? null;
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
    begin() {
      if (phase !== 'pending') return;
      if (!shouldPlayIntro(storage, override) || duration <= 0) {
        phase = 'done';
        return;
      }
      // Marked when it starts, not when it ends: leaving mid-intro must not replay it later.
      markIntroSeen(storage);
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
