// Contract between a page and the FX canvas for text drawn in vortex particles (P1.FX.20): the
// element with this attribute is the box the glyphs are drawn in (src/fx/glyphs/glyphs.ts), and its
// text (the 404 page uses "404") is what the particles spell. The element keeps that text as a
// plain fallback for every case without live FX (no JS, reduced motion, `static` tier); CSS hides it
// once the FX marks the anchor. Kept in its own tiny module so the page can import it without
// touching the lazy FX chunk.
export const GLYPH_ANCHOR_ATTRIBUTE = 'data-fx-glyphs';
/** Value while the particles fly in from the vortex and form the text. */
export const GLYPH_FORMING = 'forming';
/** Value once the particles have formed the text. */
export const GLYPH_DRAWN = 'drawn';
