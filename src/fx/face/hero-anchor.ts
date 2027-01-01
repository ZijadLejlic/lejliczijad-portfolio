// Contract between the Home hero and the FX canvas (P1.HOME.02): the element with this attribute
// is the box the head of points is drawn in (src/fx/face/hero.ts). Kept in its own tiny module so
// the hero markup can import it without touching the lazy FX chunk.
export const FACE_ANCHOR_ATTRIBUTE = 'data-fx-face';
/** Value the FX sets on the anchor once the head is formed in it (`data-fx-face="drawn"`). */
export const FACE_DRAWN = 'drawn';
/** Value while the head forms out of the dust (the intro, P1.FACE.06). */
export const FACE_FORMING = 'forming';

/**
 * On an anchor that shows a still of the head until the live one takes over (the Home hero,
 * P5.UP.18). The live head then starts formed, in the pose of the still, instead of playing the
 * intro: a face that is already there must not vanish and gather again.
 */
export const FACE_STILL_ATTRIBUTE = 'data-fx-face-still';

/**
 * Per-breakpoint look of the head, set in the hero CSS on the anchor (P1.FACE.10). `--fx-face-dim`
 * (0..1) darkens the whole head; `--fx-face-fade` (0..1) is the share of the anchor's height, from
 * its bottom, over which the head fades out, so a neck never runs into the copy below it.
 */
export const FACE_DIM_PROPERTY = '--fx-face-dim';
export const FACE_FADE_PROPERTY = '--fx-face-fade';
