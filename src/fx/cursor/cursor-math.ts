// Pure parts of the custom cursor (P1.FX.16, tech.md §7.5): the easing maths and the decision
// about when the cursor should exist or step aside. No DOM access beyond `Element.closest`, so
// unit tests run in Node; cursor.ts owns the elements and listeners.
import { inLocale, type SiteLocale } from '@/lib/i18n';

/** Share of the remaining distance the ring covers per frame at 60 FPS (tech.md §7.5). */
export const RING_LERP = 0.2;

/** The dot does not trail: lerp 1 puts it exactly on the pointer every frame. */
export const DOT_LERP = 1;

const REFERENCE_FPS = 60;

/** Same ceiling as the FX render loop: a long stall slows the ring down instead of teleporting it. */
export const MAX_DELTA_S = 0.05;

/** Delta for the first frame after the loop slept: one frame at the reference rate, not zero. */
export const FIRST_FRAME_DELTA_S = 1 / REFERENCE_FPS;

/** Closer than this (CSS px) the ring snaps to the pointer and the frame loop stops. */
export const SETTLE_DISTANCE_PX = 0.1;

export const CURSOR_HOVER_QUERY = '(hover: hover) and (pointer: fine)';
export const CURSOR_REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export interface Point {
  x: number;
  y: number;
}

/**
 * Turns a per-frame lerp (tuned at 60 FPS) into the factor for a frame of `delta` seconds, so the
 * ring trails the same way on a 30 Hz, 60 Hz or 144 Hz display: 1 - (1 - lerp)^(delta × 60).
 */
export function smoothingFactor(lerp: number, delta: number): number {
  if (lerp >= 1) return 1;
  if (!(delta > 0) || !(lerp > 0)) return 0;
  return 1 - (1 - lerp) ** (delta * REFERENCE_FPS);
}

/** The rAF timestamp difference in seconds, clamped to [0, MAX_DELTA_S]. */
export function clampDelta(deltaMs: number): number {
  if (!(deltaMs > 0)) return 0;
  return Math.min(deltaMs / 1000, MAX_DELTA_S);
}

export function followStep(current: Point, target: Point, factor: number): Point {
  return {
    x: current.x + (target.x - current.x) * factor,
    y: current.y + (target.y - current.y) * factor,
  };
}

export function hasSettled(a: Point, b: Point): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < SETTLE_DISTANCE_PX;
}

/**
 * The cursor exists only for a precise hovering pointer (a mouse or a pen, not a finger) and never
 * with reduced motion (prd.md §6.3, tech.md §7.6).
 */
export function isCursorEnabled(env: { hoverFine: boolean; reducedMotion: boolean }): boolean {
  return env.hoverFine && !env.reducedMotion;
}

/** Pointer types that move a hover cursor; touch is excluded even on hybrid devices. */
export function isHoverPointer(pointerType: string): boolean {
  return pointerType === 'mouse' || pointerType === 'pen';
}

// Fields where the pointer is an I-beam or a native widget. The system cursor stays there and the
// custom one steps aside (prd.md §6.3). Button-like inputs are left out: they are click targets.
const NON_TEXT_INPUT_TYPES = [
  'button',
  'submit',
  'reset',
  'image',
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
];
export const TEXT_ENTRY_SELECTOR = [
  `input:not(${NON_TEXT_INPUT_TYPES.map((type) => `[type="${type}"]`).join(', ')})`,
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ');

/** True when the event target is, or sits inside, a field where the system cursor must stay. */
export function isTextEntryTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') return false;
  return (target as Element).closest(TEXT_ENTRY_SELECTOR) !== null;
}

/** Attribute that marks an element as a cursor target, e.g. `data-cursor="view"` (tech.md §7.5). */
export const CURSOR_TARGET_ATTR = 'data-cursor';

export const CURSOR_STATES = ['view', 'play', 'drag', 'open'] as const;
export type CursorState = (typeof CURSOR_STATES)[number];

/** Visual-only text shown inside the ring (prd.md §6.3). The real link or button text stays. */
export const CURSOR_STATE_LABELS: Record<CursorState, string> = {
  view: 'View',
  play: 'Play',
  drag: 'Drag',
  open: 'Open',
};

const CURSOR_STATE_LABELS_BS: Record<CursorState, string> = {
  view: 'Vidi',
  play: 'Pusti',
  drag: 'Povuci',
  open: 'Otvori',
};

export function cursorStateLabel(state: CursorState, locale: SiteLocale): string {
  return inLocale(locale, CURSOR_STATE_LABELS, CURSOR_STATE_LABELS_BS)[state];
}

/** Narrows an attribute value to a known state; anything else (typos, empty) means "no state". */
export function parseCursorState(value: string | null | undefined): CursorState | null {
  return (CURSOR_STATES as readonly string[]).includes(value ?? '') ? (value as CursorState) : null;
}

/**
 * The state for whatever is under the pointer: the nearest `[data-cursor]` ancestor wins, so a
 * `drag` handle inside a `view` card shows "Drag". An unknown value on the nearest ancestor means
 * no state rather than falling through to an outer one. Text fields never get a state: the
 * system cursor stays there (prd.md §6.3).
 */
export function cursorStateFor(target: EventTarget | null): CursorState | null {
  if (!target || typeof (target as Element).closest !== 'function') return null;
  if (isTextEntryTarget(target)) return null;
  const marked = (target as Element).closest(`[${CURSOR_TARGET_ATTR}]`);
  return parseCursorState(marked?.getAttribute(CURSOR_TARGET_ATTR));
}
