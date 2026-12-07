// Contract between the Home hero and the FX canvas (P1.HOME.02): the element with this attribute
// is the box the head of points is drawn in (src/fx/face/hero.ts). Kept in its own tiny module so
// the hero markup can import it without touching the lazy FX chunk.
export const FACE_ANCHOR_ATTRIBUTE = 'data-fx-face';
