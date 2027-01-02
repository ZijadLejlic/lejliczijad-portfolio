// Shared names and geometry for the case-study screenshot viewer.

export const LIGHTBOX_ID = 'lightbox';
export const LIGHTBOX_WIDTH_ATTR = 'data-lightbox-width';
export const LIGHTBOX_HEIGHT_ATTR = 'data-lightbox-height';
export const LIGHTBOX_VIEW_ATTR = 'data-lightbox-view';
export const LIGHTBOX_MAX_WIDTH = 2000;

export const LIGHTBOX_MIN_ZOOM = 1;
export const LIGHTBOX_MAX_ZOOM = 4;
export const LIGHTBOX_ZOOM_STEP = 1.5;

export function clampZoom(zoom: number): number {
  return Math.max(LIGHTBOX_MIN_ZOOM, Math.min(LIGHTBOX_MAX_ZOOM, zoom));
}

/** Fit the entire image, including portrait and nearly square screenshots, before zooming. */
export function fittedWidth(
  width: number,
  height: number,
  availableWidth: number,
  availableHeight: number,
): number {
  return Math.min(width, availableWidth, (availableHeight * width) / height);
}

export function adjacentImage(index: number, direction: number, count: number): number {
  return count > 0 ? (index + direction + count) % count : 0;
}

export interface Point {
  x: number;
  y: number;
}

export function swipeDirection(start: Point, end: Point): -1 | 0 | 1 {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const SWIPE_THRESHOLD = 48;
  if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
