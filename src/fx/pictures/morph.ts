// Which project picture is on screen and how far it has changed into the next one (P1.FX.25).
// Pure and driven by time, not by the scroll: wherever the visitor stops, a change that has begun
// also ends, so a picture is never left half built.

/** Seconds for one picture to break up and build the next one. */
export const CHANGE_S = 1.25;
/** Seconds for the picture to appear out of the particles, or to go back into them. */
export const FORM_S = 0.9;
/** A change that is already out of date finishes this much faster, then the newest one starts. */
export const HURRY = 2.5;

export interface PictureMorph {
  /** The picture on screen, and the one it is turning into (the same one at rest). */
  readonly from: number;
  readonly to: number;
  /** 0 = only `from`, 1 = only `to`. */
  readonly change: number;
  /** 0 = loose particles, 1 = the sharp picture. */
  readonly shown: number;
  /** One sharp picture and nothing moving. */
  readonly settled: boolean;
  /** Moves on by `delta` seconds towards picture `wanted`, or away while it is not `present`. */
  update: (delta: number, wanted: number, present: boolean) => void;
  /** Starts over at `wanted` without an animation. */
  reset: (wanted: number, shown: 0 | 1) => void;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export function createPictureMorph(formSeconds = FORM_S, changeSeconds = CHANGE_S): PictureMorph {
  let from = 0;
  let to = 0;
  let change = 0;
  let shown = 0;

  return {
    get from() {
      return from;
    },
    get to() {
      return to;
    },
    get change() {
      return change;
    },
    get shown() {
      return shown;
    },
    get settled() {
      return shown === 1 && from === to;
    },
    update(delta, wanted, present) {
      shown = clamp01(shown + ((present ? 1 : -1) * delta) / formSeconds);
      if (shown === 0) {
        // Nobody sees the picture: the next one can simply be there.
        from = wanted;
        to = wanted;
        change = 0;
        return;
      }
      if (from === to) {
        if (wanted === from) return;
        to = wanted;
      }
      if (wanted === from) change -= delta / changeSeconds;
      else change += (delta / changeSeconds) * (wanted === to ? 1 : HURRY);
      if (change >= 1) from = to;
      else if (change <= 0) to = from;
      if (from === to) change = 0;
    },
    reset(wanted, start) {
      from = wanted;
      to = wanted;
      change = 0;
      shown = start;
    },
  };
}
