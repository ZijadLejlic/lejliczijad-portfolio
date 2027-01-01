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

/**
 * Where the FX stands, on the canvas as `data-fx-status` (P1.FX.04). The boot script and initFx
 * write it; CSS hides the canvas once FX has stopped (so a last frame never covers the poster),
 * and tests and the debug panel read it. No attribute: FX has not started yet (before `load` and
 * idle) or the page drives the canvas itself (`data-fx-manual`, dev harness pages).
 */
export const FX_STATUS_ATTRIBUTE = 'data-fx-status';
export type FxStatus = 'loading' | 'running' | 'static' | 'failed';

/**
 * Set once the live head can be drawn, until the FX stops (P5.UP.18). With `running` it hides the
 * still portrait of the Home hero (Hero.astro). It is on the canvas because that outlives a
 * navigation: back on Home the live head is there at once, and the still does not flash.
 */
export const FX_HEAD_ATTRIBUTE = 'data-fx-head';

/** Set while the canvas scrolls with the page (touch screens, src/fx/core/page-lock.ts). */
export const FX_PAGE_LOCK_ATTRIBUTE = 'data-fx-page-lock';

/** Set by `<FxCanvas manual />`: the page runs its own renderer, so the site FX never boots. */
export const FX_MANUAL_ATTRIBUTE = 'data-fx-manual';

type StatusTarget = Pick<Element, 'setAttribute' | 'getAttribute'>;

export function setFxStatus(canvas: StatusTarget, status: FxStatus): void {
  canvas.setAttribute(FX_STATUS_ATTRIBUTE, status);
}

export function getFxStatus(canvas: StatusTarget): FxStatus | null {
  return canvas.getAttribute(FX_STATUS_ATTRIBUTE) as FxStatus | null;
}

export function isFxManual(canvas: Pick<Element, 'hasAttribute'>): boolean {
  return canvas.hasAttribute(FX_MANUAL_ATTRIBUTE);
}
