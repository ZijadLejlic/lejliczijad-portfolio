// Contract between the Home hero and the FX canvas (P1.HOME.02): the element with this attribute
// is the box the head of points is drawn in (src/fx/face/hero.ts). Kept in its own tiny module so
// the hero markup can import it without touching the lazy FX chunk.
export const FACE_ANCHOR_ATTRIBUTE = 'data-fx-face';
/** Value the FX sets on the anchor once the head is formed in it (`data-fx-face="drawn"`). */
export const FACE_DRAWN = 'drawn';
/** Value while the head's points fly in from the vortex (the intro, P1.FACE.06). */
export const FACE_FORMING = 'forming';

/**
 * Per-breakpoint look of the head, set in the hero CSS on the anchor (P1.FACE.10). `--fx-face-dim`
 * (0..1) darkens the whole head; `--fx-face-fade` (0..1) is the share of the anchor's height, from
 * its bottom, over which the head fades out, so a neck never runs into the copy below it.
 */
export const FACE_DIM_PROPERTY = '--fx-face-dim';
export const FACE_FADE_PROPERTY = '--fx-face-fade';
/**
 * `--fx-face-vortex` (0..1, P1.FACE.12): how far the vortex disk moves onto the head, so the head
 * sits in the eye of the vortex. 1 on tablet and desktop, 0 on the phone (the head is behind the
 * copy there).
 */
export const FACE_VORTEX_PROPERTY = '--fx-face-vortex';
