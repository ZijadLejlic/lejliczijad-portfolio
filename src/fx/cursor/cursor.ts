// Custom cursor (P1.FX.16, prd.md §6.3, tech.md §7.5): a ring that trails the pointer with inertia
// and a dot that sits on it. Two decorative DOM elements, moved only with `transform` from one rAF
// loop, so nothing here triggers layout.
//
// States (P1.FX.17): the nearest `[data-cursor="view|play|drag|open"]` under the pointer grows the
// ring and shows a visual-only label. This module never touches the system cursor itself; it only
// marks <html> with `data-custom-cursor` while it is running, which is what lets cursor.css hide
// the native pointer on `play` and `drag` targets (and nowhere else). The cursor does not depend on WebGL or the FX tier: it works at every tier, is absent
// with reduced motion, and `?fx=off` does not disable it; it stays out of sight until the browser reports a pointer move.
//
// Lifecycle: `initCursor()` is idempotent per document. It follows the two media queries live, so
// the elements exist only while a hovering fine pointer is the primary input and reduced motion is
// off. The frame loop sleeps once the ring has settled, so an idle page costs nothing.

import { documentLocale } from '@/lib/i18n';

import {
  CURSOR_HOVER_QUERY,
  CURSOR_REDUCED_MOTION_QUERY,
  DOT_LERP,
  FIRST_FRAME_DELTA_S,
  RING_LERP,
  clampDelta,
  cursorStateFor,
  cursorStateLabel,
  followStep,
  hasSettled,
  isCursorEnabled,
  isHoverPointer,
  isTextEntryTarget,
  smoothingFactor,
  type CursorState,
  type Point,
} from './cursor-math';

export const CURSOR_DOT_CLASS = 'cursor-dot';
export const CURSOR_RING_CLASS = 'cursor-ring';
export const CURSOR_LABEL_CLASS = 'cursor-label';

/** Set on all three parts while a `[data-cursor]` target is under the pointer; value is the state. */
export const CURSOR_STATE_ATTR = 'data-cursor-state';

/** Set on <html> while the custom cursor runs, so CSS may hide the native pointer on media. */
export const CURSOR_ACTIVE_ATTR = 'data-custom-cursor';

/** Set while the pointer is inside the window; the CSS fades both elements on it. */
export const CURSOR_VISIBLE_ATTR = 'data-cursor-visible';

/** Set while the pointer is over a text field, where the system cursor stays. */
export const CURSOR_HIDDEN_ATTR = 'data-cursor-hidden';

export interface CursorHandle {
  /** True while the elements exist, i.e. the media queries currently allow the cursor. */
  readonly active: boolean;
  dispose: () => void;
}

const handles = new WeakMap<Document, CursorHandle>();

function createPart(doc: Document, className: string): HTMLElement {
  const element = doc.createElement('div');
  element.className = className;
  element.setAttribute('aria-hidden', 'true');
  return element;
}

function setFlag(elements: readonly HTMLElement[], attribute: string, on: boolean): void {
  for (const element of elements) {
    if (on) element.setAttribute(attribute, '');
    else element.removeAttribute(attribute);
  }
}

function place(element: HTMLElement, point: Point): void {
  element.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
}

/** Builds the elements and listeners; returns the function that removes them again. */
function mount(doc: Document, win: Window): () => void {
  const dot = createPart(doc, CURSOR_DOT_CLASS);
  const ring = createPart(doc, CURSOR_RING_CLASS);
  const label = createPart(doc, CURSOR_LABEL_CLASS);
  const parts = [dot, ring, label] as const;

  const target: Point = { x: 0, y: 0 };
  let dotAt: Point = { x: 0, y: 0 };
  let ringAt: Point = { x: 0, y: 0 };
  let seenPointer = false;
  let state: CursorState | null = null;
  let frameHandle = 0;
  let lastTimestamp = 0;

  function attach(): void {
    if (!doc.body) return;
    for (const part of parts) if (!part.isConnected) doc.body.append(part);
  }

  function setState(next: CursorState | null): void {
    if (next === state) return;
    state = next;
    for (const part of parts) {
      if (next) part.setAttribute(CURSOR_STATE_ATTR, next);
      else part.removeAttribute(CURSOR_STATE_ATTR);
    }
    // textContent only: the label comes from a fixed table, never from page content.
    // The previous text stays while the label fades out, so it does not flash empty.
    if (next) label.textContent = cursorStateLabel(next, documentLocale());
  }

  function frame(timestamp: number): void {
    frameHandle = 0;
    const delta = lastTimestamp === 0 ? FIRST_FRAME_DELTA_S : clampDelta(timestamp - lastTimestamp);
    lastTimestamp = timestamp;

    dotAt = followStep(dotAt, target, smoothingFactor(DOT_LERP, delta));
    ringAt = followStep(ringAt, target, smoothingFactor(RING_LERP, delta));
    if (hasSettled(ringAt, target)) ringAt = { x: target.x, y: target.y };

    place(dot, dotAt);
    place(ring, ringAt);
    place(label, ringAt);

    if (hasSettled(ringAt, target)) {
      lastTimestamp = 0; // Next wake-up starts with a fresh delta, not the time spent asleep.
      return;
    }
    frameHandle = win.requestAnimationFrame(frame);
  }

  function wake(): void {
    if (frameHandle === 0) frameHandle = win.requestAnimationFrame(frame);
  }

  function onPointerMove(event: PointerEvent): void {
    if (!isHoverPointer(event.pointerType)) return;
    target.x = event.clientX;
    target.y = event.clientY;
    if (!seenPointer) {
      // The first move after load (or after leaving) must not sweep the ring in from the corner.
      seenPointer = true;
      dotAt = { x: target.x, y: target.y };
      ringAt = { x: target.x, y: target.y };
    }
    attach();
    setFlag(parts, CURSOR_HIDDEN_ATTR, isTextEntryTarget(event.target));
    setState(cursorStateFor(event.target));
    setFlag(parts, CURSOR_VISIBLE_ATTR, true);
    wake();
  }

  function onPointerLeave(): void {
    seenPointer = false;
    setState(null);
    setFlag(parts, CURSOR_VISIBLE_ATTR, false);
  }

  // Astro's ClientRouter replaces <body>; the elements are ours, so put them back. The element
  // under a resting pointer is gone, so drop its state until the next move says otherwise.
  function onBeforeSwap(): void {
    setState(null);
  }

  function onAfterSwap(): void {
    attach();
  }

  doc.documentElement.setAttribute(CURSOR_ACTIVE_ATTR, '');
  attach();
  doc.addEventListener('pointermove', onPointerMove, { passive: true });
  doc.documentElement.addEventListener('pointerleave', onPointerLeave);
  doc.addEventListener('astro:before-swap', onBeforeSwap);
  doc.addEventListener('astro:after-swap', onAfterSwap);

  return () => {
    if (frameHandle !== 0) win.cancelAnimationFrame(frameHandle);
    frameHandle = 0;
    doc.removeEventListener('pointermove', onPointerMove);
    doc.documentElement.removeEventListener('pointerleave', onPointerLeave);
    doc.removeEventListener('astro:before-swap', onBeforeSwap);
    doc.removeEventListener('astro:after-swap', onAfterSwap);
    doc.documentElement.removeAttribute(CURSOR_ACTIVE_ATTR);
    for (const part of parts) part.remove();
  };
}

/**
 * Starts the cursor for `doc` (default: the current document). Calling it again returns the same
 * handle. Safe to call during SSR or in a window without matchMedia: it returns an inactive handle.
 */
export function initCursor(doc: Document = document): CursorHandle {
  const existing = handles.get(doc);
  if (existing) return existing;

  const win = doc.defaultView;
  if (!win || typeof win.matchMedia !== 'function') {
    return { active: false, dispose: () => undefined };
  }

  const hoverQuery = win.matchMedia(CURSOR_HOVER_QUERY);
  const reducedMotionQuery = win.matchMedia(CURSOR_REDUCED_MOTION_QUERY);
  let unmount: (() => void) | null = null;

  function sync(): void {
    const enabled = isCursorEnabled({
      hoverFine: hoverQuery.matches,
      reducedMotion: reducedMotionQuery.matches,
    });
    if (enabled && !unmount) unmount = mount(doc, win as Window);
    else if (!enabled && unmount) {
      unmount();
      unmount = null;
    }
  }

  hoverQuery.addEventListener('change', sync);
  reducedMotionQuery.addEventListener('change', sync);
  sync();

  const handle: CursorHandle = {
    get active() {
      return unmount !== null;
    },
    dispose() {
      hoverQuery.removeEventListener('change', sync);
      reducedMotionQuery.removeEventListener('change', sync);
      unmount?.();
      unmount = null;
      handles.delete(doc);
    },
  };
  handles.set(doc, handle);
  return handle;
}
