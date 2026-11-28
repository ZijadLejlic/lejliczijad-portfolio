// Magnetic effect for [data-magnetic] elements (P1.FX.18, tech.md §7.5): while a fine pointer is
// over the element, its inner wrapper ([data-magnetic-inner]) leans toward the pointer; when the
// pointer leaves, it springs back with a little overshoot.
//
// Only the inner wrapper moves, never the element itself:
// - layout cannot shift (transform only), and
// - the hit area stays put, so the pointer never "falls off" an element that ran away from it.
//
// It does not use the WebGL render loop (loop.ts): the effect has to work with `?fx=off`, on the
// static tier and before the FX bundle loads. It runs its own rAF chain instead, which exists only
// while an element is hovered or still settling; at rest nothing is scheduled.
//
// Off for touch (no hover or coarse pointer), for reduced motion and for disabled or busy controls.
// Keyboard focus never moves anything.

/** Fraction of the pointer-to-center distance the inner wrapper follows. */
export const MAGNETIC_STRENGTH = 0.3;
/** Longest pull in CSS px, whatever the element size. */
export const MAGNETIC_MAX_OFFSET = 12;

// Spring constants (per second², per second). Following is firm and nearly critically damped, so
// the pull feels attached; release is under-damped, which gives the elastic overshoot of the
// "elastic.out(1, 0.5)" feel in tech.md §6.5 without shipping a tween library for one effect.
export const FOLLOW_SPRING = { stiffness: 260, damping: 24 } as const;
export const RELEASE_SPRING = { stiffness: 170, damping: 8.5 } as const;

/** Below these the spring is at rest: the transform is removed and the frame chain stops. */
const REST_DISTANCE_PX = 0.05;
const REST_SPEED_PX_S = 0.5;
/** A frame longer than this (tab switch, GC pause) is slowed down instead of integrated in one step. */
const MAX_FRAME_S = 0.05;
/** Integration step; semi-implicit Euler is stable here, and 1/120 s keeps it accurate at 60 Hz. */
const SUBSTEP_S = 1 / 120;
const MS_PER_S = 1000;

const MAGNETIC_SELECTOR = '[data-magnetic]';
const INNER_SELECTOR = '[data-magnetic-inner]';
/** Controls that look busy or disabled but stay focusable (button-guard.ts) must not move either. */
const INERT_SELECTOR = ':disabled, [aria-disabled="true"]';

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SpringParams {
  readonly stiffness: number;
  readonly damping: number;
}

export interface SpringState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Offset of the inner wrapper for a pointer at `pointer`: toward it, a fraction of the way, capped. */
export function pullOffset(
  pointer: Point,
  box: Box,
  strength = MAGNETIC_STRENGTH,
  max = MAGNETIC_MAX_OFFSET,
): Point {
  const dx = (pointer.x - (box.left + box.width / 2)) * strength;
  const dy = (pointer.y - (box.top + box.height / 2)) * strength;
  const length = Math.hypot(dx, dy);
  if (length <= max) return { x: dx, y: dy };
  const scale = max / length;
  return { x: dx * scale, y: dy * scale };
}

/** Advances `state` toward `target` by `seconds`, in place. */
export function stepSpring(
  state: SpringState,
  target: Point,
  spring: SpringParams,
  seconds: number,
): void {
  let remaining = Math.min(Math.max(seconds, 0), MAX_FRAME_S);
  while (remaining > 0) {
    const h = Math.min(remaining, SUBSTEP_S);
    state.vx += (spring.stiffness * (target.x - state.x) - spring.damping * state.vx) * h;
    state.vy += (spring.stiffness * (target.y - state.y) - spring.damping * state.vy) * h;
    state.x += state.vx * h;
    state.y += state.vy * h;
    remaining -= h;
  }
}

export function isAtRest(state: SpringState, target: Point): boolean {
  return (
    Math.hypot(state.x - target.x, state.y - target.y) < REST_DISTANCE_PX &&
    Math.hypot(state.vx, state.vy) < REST_SPEED_PX_S
  );
}

export interface MagneticEnv {
  /** A real mouse or trackpad: `(hover: hover) and (pointer: fine)`. */
  hoverFine: boolean;
  reducedMotion: boolean;
}

export function isMagneticEnabled(env: MagneticEnv): boolean {
  return env.hoverFine && !env.reducedMotion;
}

/** What the field needs from one element; the DOM wiring below provides the real thing. */
export interface MagneticTarget {
  /** Where the (stationary) element is on screen right now. */
  measure: () => Box;
  /** Puts the inner wrapper at `offset`; `null` removes the transform. */
  apply: (offset: Point | null) => void;
  /** False once the element has left the document or became inert. */
  isUsable: () => boolean;
}

export interface MagneticFieldDeps {
  requestFrame: (callback: (timestamp: number) => void) => number;
  cancelFrame: (handle: number) => void;
}

export interface MagneticField {
  /** The pointer is over `target` (call again for every pointer move). */
  hover: (target: MagneticTarget, pointer: Point) => void;
  /** The pointer left the active element; it springs back. */
  release: () => void;
  /** Everything snaps to rest now (reduced motion switched on, page teardown). */
  settle: () => void;
  readonly active: MagneticTarget | null;
  /** True while a frame is pending. */
  readonly running: boolean;
}

interface Tracked {
  state: SpringState;
  target: Point;
}

/** Spring simulation without any DOM, so it is unit-testable with a fake clock. */
export function createMagneticField(deps: MagneticFieldDeps): MagneticField {
  const tracked = new Map<MagneticTarget, Tracked>();
  let active: MagneticTarget | null = null;
  let pointer: Point = { x: 0, y: 0 };
  let handle: number | null = null;
  let lastTimestamp: number | null = null;

  function trackedFor(target: MagneticTarget): Tracked {
    let entry = tracked.get(target);
    if (!entry) {
      entry = { state: { x: 0, y: 0, vx: 0, vy: 0 }, target: { x: 0, y: 0 } };
      tracked.set(target, entry);
    }
    return entry;
  }

  function drop(target: MagneticTarget): void {
    target.apply(null);
    tracked.delete(target);
    if (active === target) active = null;
  }

  function schedule(): void {
    if (handle !== null || tracked.size === 0) return;
    handle = deps.requestFrame(frame);
  }

  function isInside(box: Box, point: Point): boolean {
    return (
      point.x >= box.left &&
      point.x <= box.left + box.width &&
      point.y >= box.top &&
      point.y <= box.top + box.height
    );
  }

  function frame(timestamp: number): void {
    handle = null;
    const seconds = lastTimestamp === null ? 0 : (timestamp - lastTimestamp) / MS_PER_S;
    lastTimestamp = timestamp;

    for (const [target, entry] of [...tracked]) {
      if (!target.isUsable()) {
        drop(target);
        continue;
      }
      // A scroll can move the element out from under a still pointer without any pointer event.
      const box = target === active ? target.measure() : null;
      if (box && !isInside(box, pointer)) active = null;

      if (box && target === active) entry.target = pullOffset(pointer, box);
      else entry.target = { x: 0, y: 0 };

      stepSpring(
        entry.state,
        entry.target,
        target === active ? FOLLOW_SPRING : RELEASE_SPRING,
        seconds,
      );

      if (target !== active && isAtRest(entry.state, entry.target)) {
        drop(target);
        continue;
      }
      target.apply({ x: entry.state.x, y: entry.state.y });
    }

    if (tracked.size > 0) schedule();
    else lastTimestamp = null;
  }

  return {
    hover(target, point) {
      pointer = point;
      if (!target.isUsable()) return;
      active = target;
      trackedFor(target);
      schedule();
    },
    release() {
      active = null;
      schedule();
    },
    settle() {
      if (handle !== null) deps.cancelFrame(handle);
      handle = null;
      lastTimestamp = null;
      for (const target of [...tracked.keys()]) drop(target);
      active = null;
    },
    get active() {
      return active;
    },
    get running() {
      return handle !== null;
    },
  };
}

export interface MagneticController {
  readonly enabled: boolean;
  dispose: () => void;
}

export interface InitMagneticOptions {
  root?: Document;
}

const controllers = new WeakMap<Document, MagneticController>();

function toTarget(element: HTMLElement, inner: HTMLElement): MagneticTarget {
  return {
    measure: () => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return { left, top, width, height };
    },
    apply: (offset) => {
      if (offset === null) {
        inner.style.transform = '';
        inner.style.willChange = '';
        return;
      }
      // will-change only while the element is moving (AGENTS.md §6.3).
      inner.style.willChange = 'transform';
      inner.style.transform = `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0)`;
    },
    isUsable: () => element.isConnected && inner.isConnected && !element.matches(INERT_SELECTOR),
  };
}

/**
 * Installs the effect on a document: one delegated listener, so elements added later (navigation,
 * islands) work without any setup. Idempotent per document; returns the same controller.
 */
export function initMagnetic({ root = document }: InitMagneticOptions = {}): MagneticController {
  const existing = controllers.get(root);
  if (existing) return existing;

  const view = root.defaultView;
  if (!view) return { enabled: false, dispose: () => undefined };

  const hoverQuery = view.matchMedia('(hover: hover) and (pointer: fine)');
  const motionQuery = view.matchMedia('(prefers-reduced-motion: reduce)');
  const field = createMagneticField({
    requestFrame: (callback) => view.requestAnimationFrame(callback),
    cancelFrame: (id) => view.cancelAnimationFrame(id),
  });
  const targets = new WeakMap<HTMLElement, MagneticTarget | null>();

  function targetFor(element: HTMLElement): MagneticTarget | null {
    let target = targets.get(element);
    if (target === undefined) {
      const inner = element.querySelector<HTMLElement>(INNER_SELECTOR);
      target = inner ? toTarget(element, inner) : null;
      targets.set(element, target);
    }
    return target;
  }

  const enabled = (): boolean =>
    isMagneticEnabled({ hoverFine: hoverQuery.matches, reducedMotion: motionQuery.matches });

  function onPointerOver(event: PointerEvent): void {
    if (!enabled() || event.pointerType !== 'mouse') return;
    const element = (event.target as Element | null)?.closest<HTMLElement>(MAGNETIC_SELECTOR);
    if (!element) return;
    const target = targetFor(element);
    if (!target || target === field.active) return;
    field.hover(target, { x: event.clientX, y: event.clientY });
    // pointermove is only listened to while an element is hovered.
    root.addEventListener('pointermove', onPointerMove, { passive: true });
    element.addEventListener('pointerleave', onPointerLeave, { once: true });
  }

  function onPointerMove(event: PointerEvent): void {
    const active = field.active;
    if (!active) {
      root.removeEventListener('pointermove', onPointerMove);
      return;
    }
    field.hover(active, { x: event.clientX, y: event.clientY });
  }

  function onPointerLeave(): void {
    root.removeEventListener('pointermove', onPointerMove);
    field.release();
  }

  function onPreferenceChange(): void {
    if (enabled()) return;
    root.removeEventListener('pointermove', onPointerMove);
    field.settle();
  }

  root.addEventListener('pointerover', onPointerOver, { passive: true });
  hoverQuery.addEventListener('change', onPreferenceChange);
  motionQuery.addEventListener('change', onPreferenceChange);

  const controller: MagneticController = {
    get enabled() {
      return enabled();
    },
    dispose() {
      root.removeEventListener('pointerover', onPointerOver);
      root.removeEventListener('pointermove', onPointerMove);
      hoverQuery.removeEventListener('change', onPreferenceChange);
      motionQuery.removeEventListener('change', onPreferenceChange);
      field.settle();
      controllers.delete(root);
    },
  };
  controllers.set(root, controller);
  return controller;
}
