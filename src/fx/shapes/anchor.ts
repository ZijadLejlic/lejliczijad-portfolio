// Contract between a page and the FX canvas (P5.UP.15): the element with this attribute is the box
// in which the vortex particles draw the page's shape, and the value names the shape. A page without
// it has no particles at rest. Kept in its own tiny module so pages can import it without touching
// the lazy FX chunk.
export const SHAPE_ANCHOR_ATTRIBUTE = 'data-fx-shape';

/**
 * - `head`: the dust behind the face scan. The head itself is drawn by src/fx/face/hero.ts, so its
 *   box is a face anchor too (`data-fx-face`).
 * - `windows`: application windows.
 * - `vortex`: no shape, the whole disk at rest. Only /_dev/shield uses it, to measure text over the
 *   brightest thing the particles can draw.
 */
export const PAGE_SHAPES = ['head', 'windows', 'vortex'] as const;
export type PageShapeName = (typeof PAGE_SHAPES)[number];

export function parsePageShape(value: string | null | undefined): PageShapeName | null {
  return PAGE_SHAPES.find((name) => name === value) ?? null;
}
