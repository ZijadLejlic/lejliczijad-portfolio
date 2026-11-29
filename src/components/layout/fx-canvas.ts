// FX canvas contract (P1.FX.02). BaseLayout renders FxCanvas once per page; FX code finds the
// canvas through these values and never creates its own (tech.md §7.1). The persist name lives in
// src/lib/view-transitions.ts, next to the rest of the View Transitions contract.
export const FX_CANVAS_ID = 'fx';
export const FX_CANVAS_SELECTOR = `#${FX_CANVAS_ID}`;

/** The site's FX canvas in the current document, or null (a page outside BaseLayout). */
export function getFxCanvas(root: ParentNode = document): HTMLCanvasElement | null {
  const el = root.querySelector(FX_CANVAS_SELECTOR);
  return el instanceof HTMLCanvasElement ? el : null;
}
