// The hero head (P1.HOME.02, tech.md §7.1 step 5): draws face.bin inside the box of the page's face
// anchor (`[data-fx-face]`, only the Home hero has one). The head loads the first time an anchor is
// on the page, after the vortex already runs (so after LCP), and stays in memory for the visit; on
// pages without an anchor it is just hidden.
//
// The canvas is fixed and the anchor scrolls with the page, so placing the head on the anchor's box
// every frame makes it scroll away with the hero. Per-breakpoint placement lives in the hero CSS
// (P1.FACE.10): the anchor's box, plus a dim and a bottom fade read from its custom properties
// whenever the box changes size. The head turns towards the mouse, or sways slowly without one
// (P1.FACE.07, turn.ts), and the points around the mouse scatter and spring back (P1.FACE.08,
// scatter.ts). The first time in a session the head is on screen, its points fly in from the vortex
// (P1.FACE.06, intro.ts); the anchor is `forming` during the intro and `drawn` once the head is
// formed. While the hero scrolls away the points fly back into the vortex, and return on the way
// up (P1.FACE.09, dissolve.ts); a fully dissolved head is not drawn. The vortex disk moves onto
// the head (P1.FACE.12), and on the phone the whole vortex also recedes so the head leads
// (P1.FACE.13). Both glide in with the head and let go as it dissolves.

import { Matrix4, type Object3D, type PerspectiveCamera, type Scene } from 'three';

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
  FACE_VORTEX_PROPERTY,
  FACE_VORTEX_QUIET_PROPERTY,
} from './hero-anchor';
import { createFaceDissolve, heroScrollProgress } from './dissolve';
import { createFaceIntro, type IntroOverride, type IntroPhase, type IntroStorage } from './intro';
import { loadFace, type LoadedFace } from './loader';
import {
  createFacePoints,
  type FacePlacementLook,
  type FacePoints,
  type FacePointsFrame,
} from './points';
import { createFaceScatter, FACE_SCATTER } from './scatter';
import {
  autoTarget,
  createFaceTurn,
  facingCamera,
  pointerTarget,
  stepSpring,
  type SpringAxis,
  type TurnAngles,
} from './turn';
import {
  blendVortexPose,
  heroVortexPose,
  poseVortex,
  VORTEX_EYE,
  type HeadFrame,
} from '../vortex/view';

const FACE_ANCHOR_SELECTOR = `[${FACE_ANCHOR_ATTRIBUTE}]`;

/** Between the vortex particles (0) and the text shields (10), so shields cap the head as well. */
export const FACE_RENDER_ORDER = 5;
/** Share of the anchor's height the head (with shoulders) fills. */
export const FACE_ANCHOR_FILL = 0.92;
/** Loop order: after the simulation (−100), before drawing (0). */
const HERO_FACE_ORDER = -50;

/**
 * How the vortex disk moves onto the head and back (P1.FACE.12). `presence` springs towards 1 while
 * the head is drawn on a breakpoint that wants it (`--fx-face-vortex`) and towards 0 when the head
 * leaves the page; critically damped, so it starts and lands softly. The scroll dissolve is applied
 * on top without a spring, so the disk follows the scroll as closely as the head's points do.
 */
export const VORTEX_GLIDE = {
  /** Spring stiffness for unit mass; ~1.4 s from one pose to the other. */
  STIFFNESS: 9,
  /** Below this weight the disk is in its default pose. */
  REST: 0.0005,
} as const;

/** Critical damping for VORTEX_GLIDE.STIFFNESS. */
const GLIDE_DAMPING = 2 * Math.sqrt(VORTEX_GLIDE.STIFFNESS);

const smoothstep01 = (value: number): number => {
  const t = Math.min(Math.max(value, 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * How much of the head pose the disk takes (0..1): the glide's presence, less the scroll dissolve
 * (eased, so the disk lets go of the head gently and is fully home when the head is gone).
 */
export function vortexEyeWeight(presence: number, dissolve: number): number {
  const p = Math.min(Math.max(presence, 0), 1);
  return p * (1 - smoothstep01(dissolve));
}

/** The head's bounds on screen in world units at z = 0 (centre and height). */
export function headFrame(placement: FacePlacement, bounds: FaceBounds): HeadFrame {
  return {
    x: placement.x + bounds.centerX * placement.scale,
    y: placement.y + bounds.centerY * placement.scale,
    height: bounds.height * placement.scale,
  };
}

export interface FaceBounds {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

/** Bounding box of the first `count` points in the x/y plane (model units). */
export function faceBounds(positions: Float32Array, count: number): FaceBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const x = positions[i * 3] ?? 0;
    const y = positions[i * 3 + 1] ?? 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (count === 0) return { centerX: 0, centerY: 0, width: 0, height: 0 };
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

/** True when the box overlaps the viewport at all. */
export function boxOnScreen(box: AnchorBox, viewport: { width: number; height: number }): boolean {
  return (
    box.left < viewport.width &&
    box.left + box.width > 0 &&
    box.top < viewport.height &&
    box.top + box.height > 0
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
  viewport: () => { width: number; height: number };
  /** Mouse or pen position (touch is never present); without one the head sways on its own. */
  pointer?: Pick<PointerSnapshot, 'present' | 'ndcX' | 'ndcY'>;
  /**
   * The vortex particles: the intro's points start in this disk (P1.FACE.06), and on breakpoints
   * with `--fx-face-vortex` the disk moves onto the head (P1.FACE.12). Without it nothing moves.
   */
  vortex?: Object3D;
  /** Sets the vortex's clear eye (VortexParticles.setEye); called with the disk's pose. */
  vortexEye?: (radius: number, soft: number) => void;
  /** Quiets the whole vortex (VortexParticles.setQuiet) while the phone's head leads (P1.FACE.13). */
  vortexQuiet?: (amount: number) => void;
  /** Where the intro remembers it has played (sessionStorage); null plays it every page load. */
  introStorage?: IntroStorage | null;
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
 * The intro's model y range, top first: from the top of the head down to the middle of the bottom
 * fade, so points that end up faded out (the neck) do not take the last part of the intro.
 */
export function introRange(
  bounds: FaceBounds,
  look: FacePlacementLook | null,
): { top: number; bottom: number } {
  const top = bounds.centerY + bounds.height / 2;
  const boundsBottom = bounds.centerY - bounds.height / 2;
  const fadeMiddle =
    look && look.fadeHigh > look.fadeLow ? (look.fadeLow + look.fadeHigh) / 2 : -Infinity;
  return { top, bottom: Math.min(Math.max(boundsBottom, fadeMiddle), top) };
}

/**
 * The element whose scroll drives the dissolve: the hero section around the anchor (the anchor
 * itself is oversized and offset per breakpoint, so its box says little about the hero's scroll).
 */
export function dissolveSection(anchor: Element): Element {
  return anchor.closest('section') ?? anchor;
}

export interface HeroFace {
  /** Call once per frame before rendering. */
  update: (frame: FacePointsFrame) => void;
  /** The current head turn, for the debug panel and tests. */
  readonly turn: FaceTurnSnapshot;
  /** The hover scatter (P1.FACE.08), for the debug panel and tests. */
  readonly scatter: FaceScatterSnapshot;
  /** The intro (P1.FACE.06), for the debug panel and tests. */
  readonly intro: FaceIntroSnapshot;
  /** The scroll dissolve (P1.FACE.09): 0 = whole head, 1 = back in the vortex. */
  readonly dissolve: number;
  /** How much of the head pose the vortex disk has (P1.FACE.12): 0 = its own pose, 1 = around. */
  readonly vortexWeight: number;
  /** How much the vortex is quieted (P1.FACE.13): 0 = full strength. */
  readonly vortexQuiet: number;
  dispose: () => void;
}

export function attachHeroFace(options: HeroFaceOptions): HeroFace {
  const {
    loop,
    scene,
    camera,
    quality,
    mobile,
    url,
    viewport,
    pointer,
    vortex,
    vortexEye,
    vortexQuiet,
    onError,
  } = options;
  const root = options.root ?? document;
  const intro = createFaceIntro({
    storage: options.introStorage ?? null,
    override: options.introOverride ?? null,
  });
  const turn = createFaceTurn();
  const scatter = createFaceScatter();
  const dissolve = createFaceDissolve();
  let scatterRadius = 0;
  let turnMode: FaceTurnMode = 'none';
  let face: FacePoints | null = null;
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
  // The vortex glide (P1.FACE.12): the breakpoint's wish (from the anchor's style), the spring,
  // the last head on screen (the disk glides home from there) and the applied weight.
  let vortexWish = 0;
  let presence: SpringAxis = { value: 0, velocity: 0 };
  let lastHead: HeadFrame | null = null;
  let vortexWeight = 0;
  let posed = false;
  // The phone's quiet vortex (P1.FACE.13): its own wish and spring, on the same glide, so a
  // breakpoint change (a phone turned sideways) glides between the two looks instead of jumping.
  let quietWish = 0;
  let quietPresence: SpringAxis = { value: 0, velocity: 0 };
  let quiet = 0;

  /** Moves the disk for this frame; `head` is null when no head is on screen. */
  const glideVortex = (delta: number, head: HeadFrame | null, gone: number): void => {
    if (!vortex) return;
    quietPresence = stepSpring(
      quietPresence,
      head ? quietWish : 0,
      delta,
      VORTEX_GLIDE.STIFFNESS,
      GLIDE_DAMPING,
    );
    const nextQuiet = vortexEyeWeight(quietPresence.value, gone);
    const settledQuiet = nextQuiet < VORTEX_GLIDE.REST ? 0 : nextQuiet;
    if (settledQuiet !== quiet) {
      quiet = settledQuiet;
      vortexQuiet?.(quiet);
    }
    if (head) lastHead = head;
    presence = stepSpring(
      presence,
      head ? vortexWish : 0,
      delta,
      VORTEX_GLIDE.STIFFNESS,
      GLIDE_DAMPING,
    );
    vortexWeight = vortexEyeWeight(presence.value, gone);
    if (vortexWeight < VORTEX_GLIDE.REST || !lastHead) {
      vortexWeight = 0;
      // Settle exactly on the default pose once, then leave the disk alone.
      if (posed) {
        posed = false;
        poseVortex(vortex);
        vortexEye?.(0, VORTEX_EYE.EYE_SOFT);
        face?.setVortexFrame(vortex.matrixWorld);
      }
      return;
    }
    posed = true;
    const pose = blendVortexPose(heroVortexPose(lastHead, camera.position.z), vortexWeight);
    poseVortex(vortex, pose);
    vortexEye?.(pose.eye, VORTEX_EYE.EYE_SOFT);
    // The intro and the dissolve fly the points to and from the disk where it is now.
    face?.setVortexFrame(vortex.matrixWorld);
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
        face = createFacePoints({ face: loaded });
        bounds = faceBounds(loaded.positions, loaded.count);
        face.points.renderOrder = FACE_RENDER_ORDER;
        // Yaw around the head's own vertical axis, then pitch: a head turns, then nods.
        face.points.rotation.order = 'YXZ';
        face.points.visible = false;
        if (vortex) {
          vortex.updateMatrixWorld();
          face.setVortexFrame(new Matrix4().copy(vortex.matrixWorld));
        }
        scene.add(face.points);
      },
      // No head is fine: the vortex keeps running on its own.
      (error: unknown) => onError?.(error),
    );
  };

  const stop = loop.subscribe(
    ({ delta, time }) => {
      const anchor = root.querySelector(FACE_ANCHOR_SELECTOR);
      if (!anchor) {
        if (face) face.points.visible = false;
        turnMode = 'none';
        glideVortex(delta, null, 0);
        return;
      }
      if (!loading) load();
      if (!face || !bounds) {
        glideVortex(delta, null, 0);
        return;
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
      const gone = dissolve.step(
        heroScrollProgress(sectionBox.top, sectionBox.height),
        delta,
        placement === null,
      );
      face.points.visible = placement !== null && gone < 1;
      if (!placement || gone >= 1) {
        turnMode = 'none';
        // Scrolled away: the dissolve is complete, so the disk is home (weight 0).
        glideVortex(delta, placement && headFrame(placement, bounds), gone);
        return;
      }
      face.setDissolve(gone);
      face.points.position.set(placement.x, placement.y, 0);
      face.points.scale.setScalar(placement.scale);
      // The first frame on screen starts the intro (or skips it, when this session has seen it).
      intro.begin();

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
        vortexWish = parseUnitShare(style.getPropertyValue(FACE_VORTEX_PROPERTY));
        quietWish = parseUnitShare(style.getPropertyValue(FACE_VORTEX_QUIET_PROPERTY));
        applyLook();
      }
      glideVortex(delta, headFrame(placement, bounds), gone);
      face.setIntro({ form: intro.progress, ...introRange(bounds, look) });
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
    },
    { order: HERO_FACE_ORDER },
  );

  return {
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
    get vortexWeight() {
      return vortexWeight;
    },
    get vortexQuiet() {
      return quiet;
    },
    dispose() {
      disposed = true;
      stop();
      if (vortex && posed) {
        poseVortex(vortex);
        vortexEye?.(0, VORTEX_EYE.EYE_SOFT);
      }
      if (quiet > 0) vortexQuiet?.(0);
      face?.dispose();
      face = null;
    },
  };
}
