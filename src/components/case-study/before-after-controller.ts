// Behaviour of the BeforeAfter slider (P1.DS.24). The page ships two labelled columns, which is
// what visitors without JavaScript and print get. On every page load this turns each comparison
// into one stacked image with a divider: drag anywhere on it (mouse, pen or finger), or focus the
// role="slider" handle and use the arrow, Page and Home/End keys.
//
// A custom slider instead of <input type="range">: a native range only moves when its thumb is
// grabbed on iOS Safari, and the divider must follow a drag that starts anywhere on the image.
//
// Pointer and key listeners are delegated on the document once per visit, so comparisons added by
// a view transition work without re-initialising; only the enhancement runs per page.

import { onPage } from '@/lib/lifecycle';

import {
  AFTER_LABEL_ATTR,
  BEFORE_AFTER_ATTR,
  BEFORE_AFTER_DRAGGING_ATTR,
  BEFORE_AFTER_HANDLE_ATTR,
  BEFORE_AFTER_STAGE_ATTR,
  BEFORE_AFTER_STATE_ATTR,
  BEFORE_LABEL_ATTR,
  POSITION_DEFAULT,
  POSITION_PROPERTY,
  clampPosition,
  keyPosition,
  pointerPosition,
  positionValueText,
  reportedPosition,
} from './before-after';

const ROOT_SELECTOR = `[${BEFORE_AFTER_ATTR}]`;
const STAGE_SELECTOR = `[${BEFORE_AFTER_STAGE_ATTR}]`;
const HANDLE_SELECTOR = `[${BEFORE_AFTER_HANDLE_ATTR}]`;

/** Current position of every enhanced comparison; the DOM only holds the rounded value. */
const positions = new WeakMap<HTMLElement, number>();

interface Drag {
  root: HTMLElement;
  stage: HTMLElement;
  pointerId: number;
}

let drag: Drag | null = null;
const installed = new WeakSet<Document>();

function handleOf(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(HANDLE_SELECTOR);
}

/** Moves the divider and updates what the slider reports. */
export function setPosition(root: HTMLElement, value: number): void {
  const position = clampPosition(value);
  positions.set(root, position);
  // CSSOM writes are not blocked by the CSP (tech.md §13.3); a style="" attribute in HTML would be.
  root.style.setProperty(POSITION_PROPERTY, String(position));

  const handle = handleOf(root);
  if (!handle) return;
  const before = handle.getAttribute(BEFORE_LABEL_ATTR) ?? 'Before';
  const after = handle.getAttribute(AFTER_LABEL_ATTR) ?? 'After';
  handle.setAttribute('aria-valuenow', String(reportedPosition(position)));
  handle.setAttribute('aria-valuetext', positionValueText(position, before, after));
}

export function getPosition(root: HTMLElement): number {
  return positions.get(root) ?? POSITION_DEFAULT;
}

function enhance(root: HTMLElement): void {
  const handle = handleOf(root);
  if (!handle || !root.querySelector(STAGE_SELECTOR)) return;
  handle.hidden = false;
  setPosition(root, positions.get(root) ?? POSITION_DEFAULT);
  root.setAttribute(BEFORE_AFTER_STATE_ATTR, 'interactive');
}

function moveTo(event: PointerEvent, active: Drag): void {
  const rect = active.stage.getBoundingClientRect();
  setPosition(active.root, pointerPosition(event.clientX, rect.left, rect.width));
}

function endDrag(): void {
  if (!drag) return;
  const { root, stage, pointerId } = drag;
  if (stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId);
  root.removeAttribute(BEFORE_AFTER_DRAGGING_ATTR);
  drag = null;
}

function onPointerDown(event: PointerEvent): void {
  if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
  const stage =
    event.target instanceof Element ? event.target.closest<HTMLElement>(STAGE_SELECTOR) : null;
  const root = stage?.closest<HTMLElement>(ROOT_SELECTOR);
  if (!stage || !root || root.getAttribute(BEFORE_AFTER_STATE_ATTR) !== 'interactive') return;

  // Mouse: no text selection or image drag while dragging. Touch keeps its default, so a vertical
  // swipe still scrolls the page (touch-action: pan-y on the stage) and only cancels the drag.
  if (event.pointerType === 'mouse') event.preventDefault();
  endDrag();
  drag = { root, stage, pointerId: event.pointerId };
  try {
    stage.setPointerCapture(event.pointerId);
  } catch {
    // A pointer the browser no longer tracks (it was released before this ran): no capture, but
    // moves over the stage still arrive through the document listeners.
  }
  root.setAttribute(BEFORE_AFTER_DRAGGING_ATTR, '');
  // Keyboard users who clicked first can carry on with the arrows; no scroll jump on focus.
  handleOf(root)?.focus({ preventScroll: true });
  moveTo(event, drag);
}

function onPointerMove(event: PointerEvent): void {
  if (drag?.pointerId === event.pointerId) moveTo(event, drag);
}

function onPointerEnd(event: PointerEvent): void {
  if (drag?.pointerId === event.pointerId) endDrag();
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const handle =
    event.target instanceof Element ? event.target.closest<HTMLElement>(HANDLE_SELECTOR) : null;
  const root = handle?.closest<HTMLElement>(ROOT_SELECTOR);
  if (!root) return;
  const next = keyPosition(event.key, getPosition(root), event.shiftKey);
  if (next === null) return;
  event.preventDefault();
  setPosition(root, next);
}

function onDragStart(event: DragEvent): void {
  if (event.target instanceof Element && event.target.closest(STAGE_SELECTOR)) {
    event.preventDefault();
  }
}

function initComparisons(): (() => void) | undefined {
  const roots = document.querySelectorAll<HTMLElement>(ROOT_SELECTOR);
  for (const root of roots) enhance(root);
  // A drag in progress belongs to the old page.
  return roots.length === 0 ? undefined : endDrag;
}

/** Enhances every comparison on each page load; listeners are installed once per document. */
export function installBeforeAfter(doc: Document = document): void {
  if (installed.has(doc)) return;
  installed.add(doc);
  doc.addEventListener('pointerdown', onPointerDown);
  doc.addEventListener('pointermove', onPointerMove);
  doc.addEventListener('pointerup', onPointerEnd);
  doc.addEventListener('pointercancel', onPointerEnd);
  doc.addEventListener('lostpointercapture', onPointerEnd);
  doc.addEventListener('keydown', onKeyDown);
  doc.addEventListener('dragstart', onDragStart);
  onPage(initComparisons);
}
