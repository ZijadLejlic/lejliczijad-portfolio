// The hero head (P1.HOME.02, tech.md §7.1 step 5): draws face.bin inside the box of the page's face
// anchor (`[data-fx-face]`: the Home hero, and the page shape on About, P5.UP.15). The head loads
// the first time an anchor is on the page, after the vortex already runs (so after LCP), and stays in memory for the visit; on
// pages without an anchor it is just hidden.
//
// The canvas is fixed and the anchor scrolls with the page, so placing the head on the anchor's box
// every frame makes it scroll away with the hero. Per-breakpoint placement lives in the hero CSS
// (P1.FACE.10): the anchor's box, plus a dim and a bottom fade read from its custom properties
// whenever the box changes size. The head turns towards the mouse, or sways slowly without one
// (P1.FACE.07, turn.ts), and the points around the mouse scatter and spring back (P1.FACE.08,
// scatter.ts). The back of the head comes apart into a stream of blue dust (P1.FACE.16, stream.ts),
// which the vortex's own particles join (heroStream in home-orbit.glsl). The first time after a
// page load the head is on screen, it forms out of that dust (P1.FACE.06, intro.ts); the anchor is
// `forming` during the intro and `drawn` once the head is formed. Where a still of the head already
// stands (the Home hero, P5.UP.18) it starts formed and takes over from the still. While the hero
// scrolls away the whole head joins the stream, and returns on the way up (P1.FACE.09,
// dissolve.ts); a fully dissolved head is not drawn. A soft blue glow behind the head (glow.ts)
// comes and goes with it.

import type { Object3D, PerspectiveCamera, Scene } from 'three';

import type { Quality } from '../core/capabilities';
import type { PointerSnapshot } from '../core/input';
import type { RenderLoop } from '../core/loop';
import { TRANSITION_ATTRIBUTE } from '../transitions/controller';
import {
  FACE_ANCHOR_ATTRIBUTE,
  FACE_DIM_PROPERTY,
  FACE_DRAWN,
  FACE_FADE_PROPERTY,
  FACE_FORMING,
  FACE_STILL_ATTRIBUTE,
} from './hero-anchor';
import { createFaceDissolve, heroScrollProgress } from './dissolve';
import { createFaceGlow } from './glow';
import { createFaceIntro, type IntroOverride, type IntroPhase } from './intro';
import { faceBudget, loadFace, type LoadedFace } from './loader';
import {
  createFacePoints,
  type FacePlacementLook,
  type FacePoints,
  type FacePointsFrame,
} from './points';
import { createFaceScatter, FACE_SCATTER } from './scatter';
import { headGone } from './stream';
import { autoTarget, createFaceTurn, facingCamera, pointerTarget, type TurnAngles } from './turn';

const FACE_ANCHOR_SELECTOR = `[${FACE_ANCHOR_ATTRIBUTE}]`;

/** Between the vortex particles (0) and the text shields (10), so shields cap the head as well. */
export const FACE_RENDER_ORDER = 5;
/** Share of the anchor's height the head fills, from the crown to CHIN_Y. */
export const FACE_ANCHOR_FILL = 0.92;
/** The portrait ends here (model y); below is the neck of the scan, which the hero fades out. */
export const CHIN_Y = -0.47;
/** Loop order: after the simulation (−100), before drawing (0). */
const HERO_FACE_ORDER = -50;

export interface FaceBounds {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

/** Bounding box in the x/y plane (model units) of the first `count` points above `floor`. */
export function faceBounds(positions: Float32Array, count: number, floor = -Infinity): FaceBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const x = positions[i * 3] ?? 0;
    const y = positions[i * 3 + 1] ?? 0;
    if (y < floor) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (minX > maxX) return { centerX: 0, centerY: 0, width: 0, height: 0 };
  return {
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export interface AnchorBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FacePlacement {
  /** World position of the model origin on the z = 0 plane. */
  x: number;
  y: number;
  scale: number;
}

/**
 * Where the head goes so its bounds fill the anchor box (CSS px, viewport coordinates) on the z = 0
 * plane of a perspective camera at `cameraZ` looking down −z. The head is scaled to the box's
 * height and centred in it; a box wider than the head leaves room on the sides. Returns null for an
 * empty box or empty bounds.
 */
export function placeFace(
  box: AnchorBox,
  viewport: { width: number; height: number },
  camera: { z: number; fov: number },
  bounds: FaceBounds,
  fill: number = FACE_ANCHOR_FILL,
): FacePlacement | null {
  if (box.width <= 0 || box.height <= 0 || bounds.height <= 0 || viewport.height <= 0) return null;
  const visibleHeight = 2 * camera.z * Math.tan(((camera.fov / 2) * Math.PI) / 180);
  const worldPerPx = visibleHeight / viewport.height;
  const scale = (box.height * fill * worldPerPx) / bounds.height;
  const centerPxX = box.left + box.width / 2 - viewport.width / 2;
  const centerPxY = box.top + box.height / 2 - viewport.height / 2;
  return {
    x: centerPxX * worldPerPx - bounds.centerX * scale,
    y: -centerPxY * worldPerPx - bounds.centerY * scale,
    scale,
  };
}

/** Height of the camera's view on the z = 0 plane, in world units. */
function visibleHeightAt(camera: { position: { z: number }; fov: number }): number {
  return 2 * camera.position.z * Math.tan(((camera.fov / 2) * Math.PI) / 180);
}

/** A unit share (0..1) from a CSS custom property value; anything unreadable is 0. */
export function parseUnitShare(value: string): number {
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return 0;
  return Math.min(Math.max(number, 0), 1);
}

/**
 * The placement look in model units: `fade` is a share of the anchor's height from its bottom, and
 * the head's bounds fill `fill` of that height, centred (placeFace), so the anchor's bottom edge
 * is at `centerY − height / fill / 2` in model y.
 */
export function placementLook(
  bounds: FaceBounds,
  style: { dim: number; fade: number },
  fill: number = FACE_ANCHOR_FILL,
): FacePlacementLook {
  if (style.fade <= 0 || bounds.height <= 0) return { dim: style.dim, fadeLow: 0, fadeHigh: 0 };
  const anchorHeight = bounds.height / fill;
  const bottom = bounds.centerY - anchorHeight / 2;
  return { dim: style.dim, fadeLow: bottom, fadeHigh: bottom + style.fade * anchorHeight };
}

/** True when the box overlaps the viewport, or the canvas around it, at all. */
export function boxOnScreen(
  box: AnchorBox,
  viewport: { width: number; height: number; margin?: number },
): boolean {
  const margin = viewport.margin ?? 0;
  return (
    box.left < viewport.width &&
    box.left + box.width > 0 &&
    box.top < viewport.height + margin &&
    box.top + box.height > -margin
  );
}

/** The opacity of the <main> around the anchor (animated by the page transition), 0..1. */
export function contentOpacityOf(anchor: Element): number {
  const main = anchor.closest('main');
  if (!main) return 1;
  const value = Number.parseFloat(getComputedStyle(main).opacity);
  return Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 1;
}

export interface HeroFaceOptions {
  loop: RenderLoop;
  scene: Scene;
  camera: PerspectiveCamera;
  quality: Exclude<Quality, 'static'>;
  mobile: boolean;
  url: string;
  viewport: () => { width: number; height: number; margin?: number };
  /** Mouse or pen position (touch is never present); without one the head sways on its own. */
  pointer?: Pick<PointerSnapshot, 'present' | 'ndcX' | 'ndcY'>;
  /**
   * Told when the head comes on screen or leaves it: the vortex particles are only depth tested
   * against the head (VortexParticles.setBehindHead) while it is there.
   */
  onShow?: (shown: boolean) => void;
  /** Told once, in the first frame that can draw the head: a still of it can go. */
  onReady?: () => void;
  /**
   * Compiles the programs of this object without blocking the page and resolves when it can draw
   * (three's `compileAsync`). Without it the head compiles when it draws for the first time, which
   * froze the page transition to About for 300 ms (P5.UP.22).
   */
  compile?: (object: Object3D) => Promise<unknown>;
  /** `?intro=on|off` (dev and tests). */
  introOverride?: IntroOverride;
  onError?: (error: unknown) => void;
  root?: Document;
}

/** What drives the head turn: the mouse, the idle sway, or nothing (no head on screen). */
export type FaceTurnMode = 'pointer' | 'auto' | 'none';

export interface FaceTurnSnapshot {
  mode: FaceTurnMode;
  /** Degrees, relative to looking at the viewer (0, 0). */
  yawDeg: number;
  pitchDeg: number;
}

export interface FaceScatterSnapshot {
  /** The scatter field's amount: 0 at rest, ~0.3 under a resting mouse, up to ~1.2 moving. */
  amount: number;
  /** Field radius in CSS px (a share of the head's height on screen); 0 with no head. */
  radiusPx: number;
}

export interface FaceIntroSnapshot {
  phase: IntroPhase;
  /** 0 … 1; 1 once the head is formed. */
  progress: number;
}

/**
 * The element whose scroll drives the dissolve: the hero section around the anchor (the anchor
 * itself is oversized and offset per breakpoint, so its box says little about the hero's scroll).
 */
export function dissolveSection(anchor: Element): Element {
  return anchor.closest('section') ?? anchor;
}

export interface HeroFace {
  setQuality: (tier: HeroFaceOptions['quality']) => void;
  /** Call once per frame before rendering. */
  update: (frame: FacePointsFrame) => void;
  /** The current head turn, for the debug panel and tests. */
  readonly turn: FaceTurnSnapshot;
  /** The hover scatter (P1.FACE.08), for the debug panel and tests. */
  readonly scatter: FaceScatterSnapshot;
  /** The intro (P1.FACE.06), for the debug panel and tests. */
  readonly intro: FaceIntroSnapshot;
  /** The scroll dissolve (P1.FACE.09): 0 = the portrait, 1 = all dust. */
  readonly dissolve: number;
  dispose: () => void;
}

export function attachHeroFace(options: HeroFaceOptions): HeroFace {
  const { loop, scene, camera, quality, mobile, url, viewport, pointer, onShow, onReady, onError } =
    options;
  const { compile } = options;
  const root = options.root ?? document;
  const intro = createFaceIntro({ override: options.introOverride ?? null });
  const turn = createFaceTurn();
  const scatter = createFaceScatter();
  const dissolve = createFaceDissolve();
  let scatterRadius = 0;
  let turnMode: FaceTurnMode = 'none';
  let face: FacePoints | null = null;
  let currentTier = quality;
  let budget: Pick<LoadedFace, 'count' | 'tiers'> | null = null;
  const setQuality = (tier: HeroFaceOptions['quality']): void => {
    currentTier = tier;
    if (face && budget) face.setBudget(faceBudget(budget, tier, mobile), mobile && tier !== 'low');
  };
  let bounds: FaceBounds | null = null;
  let loading = false;
  let disposed = false;
  // The look is read from the anchor's computed style only when the anchor or its size changes
  // (a breakpoint changes the box), never every frame.
  let styledAnchor: Element | null = null;
  let styledWidth = -1;
  let styledHeight = -1;
  let look: FacePlacementLook | null = null;
  // How visible the page around the head is: 1, except during a page transition (P1.FX.14), when
  // <main> fades into the vortex and the head must fade with it instead of popping off at the swap.
  let contentOpacity = 1;
  const glow = createFaceGlow();
  scene.add(glow.mesh);
  let shown = false;
  let ready = false;
  let compiled = !compile;

  const show = (next: boolean): void => {
    if (face) face.points.visible = next;
    glow.mesh.visible = next;
    if (next === shown) return;
    shown = next;
    onShow?.(shown);
  };

  const applyLook = (): void => {
    if (!face || !look) return;
    face.setPlacementLook({ ...look, dim: 1 - (1 - look.dim) * contentOpacity });
  };

  const load = (): void => {
    loading = true;
    loadFace({ url, quality, mobile }).then(
      (loaded: LoadedFace) => {
        if (disposed) return;
        face = createFacePoints({ face: loaded, fine: mobile && quality !== 'low' });
        // Keep the initial ceiling decoded so recovery never needs another download.
        budget = { count: loaded.count, tiers: loaded.tiers };
        if (currentTier !== quality) setQuality(currentTier);
        bounds = faceBounds(loaded.positions, loaded.count, CHIN_Y);
        face.points.renderOrder = FACE_RENDER_ORDER;
        // Yaw around the head's own vertical axis, then pitch: a head turns, then nods.
        face.points.rotation.order = 'YXZ';
        face.points.visible = false;
        scene.add(face.points);
        if (!compile) return;
        const done = (): void => {
          compiled = true;
        };
        // A program that failed is reported by three when it draws; waiting for it would hide that.
        Promise.all([compile(face.points), compile(glow.mesh)]).then(done, done);
      },
      // No head is fine: the vortex keeps running on its own.
      (error: unknown) => onError?.(error),
    );
  };

  const stop = loop.subscribe(
    ({ delta, time }) => {
      const anchor = root.querySelector(FACE_ANCHOR_SELECTOR);
      if (styledAnchor !== anchor) styledAnchor = null;
      if (!anchor) {
        show(false);
        turnMode = 'none';
        return;
      }
      if (!loading) load();
      if (!face || !bounds || !compiled) return;
      if (!ready) {
        ready = true;
        onReady?.();
      }
      // The intro runs on its own clock once started, also while the hero is scrolled away.
      intro.step(delta);
      const size = viewport();
      const box = anchor.getBoundingClientRect();
      const placement = boxOnScreen(box, size)
        ? placeFace(box, size, { z: camera.position.z, fov: camera.fov }, bounds)
        : null;
      // Scroll dissolve (P1.FACE.09): off screen the progress jumps to the scroll target, so a head
      // brought back by a jump (Home, an anchor link) re-forms in view instead of the other way.
      const section = dissolveSection(anchor);
      const sectionBox = section === anchor ? box : section.getBoundingClientRect();
      const scrolled = dissolve.step(
        heroScrollProgress(sectionBox.top, sectionBox.height),
        delta,
        placement === null,
      );
      show(placement !== null && scrolled < 1);
      if (!placement || scrolled >= 1) {
        turnMode = 'none';
        return;
      }
      face.points.position.set(placement.x, placement.y, 0);
      face.points.scale.setScalar(placement.scale);
      // The first frame on screen starts the intro, or skips it.
      intro.begin(anchor.hasAttribute(FACE_STILL_ATTRIBUTE));
      const gone = headGone(intro.progress, scrolled);
      face.setGone(gone);

      const pxPerWorld = size.height / visibleHeightAt(camera);
      const pointerPx = pointer?.present
        ? {
            x: ((pointer.ndcX + 1) / 2) * size.width,
            y: ((1 - pointer.ndcY) / 2) * size.height,
          }
        : null;

      // Hover scatter (P1.FACE.08): the radius follows the head's size on screen, so the hole looks
      // the same on every breakpoint.
      const field = scatter.step({ pointer: pointerPx, delta, viewportHeight: size.height });
      scatterRadius = FACE_SCATTER.RADIUS * bounds.height * placement.scale * pxPerWorld;
      face.setScatter({
        x: field.x,
        y: field.y,
        amount: field.amount,
        radius: scatterRadius,
        push: FACE_SCATTER.PUSH * scatterRadius,
        lift: FACE_SCATTER.LIFT,
      });

      // The springs only run while the head is on screen; off screen it keeps its last pose.
      let target: TurnAngles;
      if (pointerPx) {
        turnMode = 'pointer';
        // The face on screen: the model origin (nose tip in x and y) projected from z = 0.
        const faceOnScreen = {
          x: size.width / 2 + placement.x * pxPerWorld,
          y: size.height / 2 - placement.y * pxPerWorld,
        };
        target = pointerTarget(pointerPx, faceOnScreen, size);
      } else {
        turnMode = 'auto';
        target = autoTarget(time);
      }
      // The springs work relative to looking at the viewer; the facing angle is added unsprung, so
      // the head keeps looking at the viewer while the hero scrolls.
      const angles = turn.step(target, delta);
      const facing = facingCamera(placement, camera.position.z);
      face.points.rotation.set(-(facing.pitch + angles.pitch), facing.yaw + angles.yaw, 0);
      if (anchor !== styledAnchor || box.width !== styledWidth || box.height !== styledHeight) {
        styledAnchor = anchor;
        styledWidth = box.width;
        styledHeight = box.height;
        const style = getComputedStyle(anchor);
        look = placementLook(bounds, {
          dim: parseUnitShare(style.getPropertyValue(FACE_DIM_PROPERTY)),
          fade: parseUnitShare(style.getPropertyValue(FACE_FADE_PROPERTY)),
        });
        applyLook();
      }
      // Marks the anchor for tests and debugging (the anchor itself stays empty): `forming` while
      // the points fly in, `drawn` once the head is formed.
      const mark = intro.phase === 'playing' ? FACE_FORMING : FACE_DRAWN;
      if (anchor.getAttribute(FACE_ANCHOR_ATTRIBUTE) !== mark) {
        anchor.setAttribute(FACE_ANCHOR_ATTRIBUTE, mark);
      }
      // The animated opacity is read only while a transition runs, never on a still page.
      const opacity = root.documentElement.hasAttribute(TRANSITION_ATTRIBUTE)
        ? contentOpacityOf(anchor)
        : 1;
      if (opacity !== contentOpacity) {
        contentOpacity = opacity;
        applyLook();
      }
      glow.place(placement, (1 - gone) * contentOpacity);
    },
    { order: HERO_FACE_ORDER },
  );

  return {
    setQuality,
    update(frame) {
      if (face?.points.visible) face.update(frame);
    },
    get turn() {
      return {
        mode: turnMode,
        yawDeg: (turn.yaw * 180) / Math.PI,
        pitchDeg: (turn.pitch * 180) / Math.PI,
      };
    },
    get scatter() {
      return { amount: scatter.field.amount, radiusPx: scatterRadius };
    },
    get intro() {
      return { phase: intro.phase, progress: intro.progress };
    },
    get dissolve() {
      return dissolve.progress;
    },
    dispose() {
      disposed = true;
      stop();
      show(false);
      glow.dispose();
      face?.dispose();
      face = null;
    },
  };
}
