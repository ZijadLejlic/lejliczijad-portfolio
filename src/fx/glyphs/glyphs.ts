// Particle glyphs (P1.FX.20, tech.md §7.4): vortex particles that fly out of the disk and spell
// the text of the page's glyph anchor (`[data-fx-glyphs]`, only the 404 page has one). The text is
// rasterised and sampled the first time an anchor is on a page (after the vortex runs, so after
// LCP) and stays in memory for the visit; on pages without an anchor the points are hidden.
//
// The canvas is fixed and the anchor scrolls with the page, so the points are placed on the
// anchor's box every frame. The text fits the box (contain), left-aligned like the page's copy.
// Every new anchor (every visit to a 404 page) plays the intro once: the anchor reads `forming`
// while the dots fly in and `drawn` once the text is formed, and CSS hides the anchor's own text
// (the fallback) as soon as it is marked. During a page transition the dots fade with <main>, as
// the head does (P1.FX.14).

import { Matrix4, type Object3D, type PerspectiveCamera, type Scene } from 'three';

import type { Quality } from '../core/capabilities';
import type { RenderLoop } from '../core/loop';
import { boxOnScreen, contentOpacityOf, type AnchorBox } from '../face/hero';
import { createFaceIntro, type FaceIntro, type IntroOverride } from '../face/intro';
import { TRANSITION_ATTRIBUTE } from '../transitions/controller';
import { GLYPH_ANCHOR_ATTRIBUTE, GLYPH_DRAWN, GLYPH_FORMING } from './anchor';
import { GLYPH_LOOK, createGlyphPoints, glyphPointPx, type GlyphPoints } from './points';
import { glyphBudget, rasterizeText, sampleMask, type GlyphCloud, type GlyphMask } from './sample';

const GLYPH_ANCHOR_SELECTOR = `[${GLYPH_ANCHOR_ATTRIBUTE}]`;

/** Same layer as the head: above the vortex particles (0), below the text shields (10). */
export const GLYPH_RENDER_ORDER = 5;
/** Share of the anchor box the text fills (contain). */
export const GLYPH_ANCHOR_FILL = 1;
/** Loop order: after the simulation (−100), before drawing (0). */
const GLYPHS_ORDER = -50;

export interface GlyphPlacement {
  /** World position of the cloud's origin on the z = 0 plane. */
  x: number;
  y: number;
  /** World units per model unit. */
  scale: number;
  /** CSS px per model unit. */
  pxPerUnit: number;
}

/**
 * Where the cloud goes so the text fits the anchor box (CSS px, viewport coordinates) on the z = 0
 * plane of a perspective camera at `cameraZ` looking down −z: as large as fits (contain), left
 * edge on the box's left edge, centred vertically. Null for an empty box or an empty cloud.
 */
export function placeGlyphs(
  box: AnchorBox,
  viewport: { width: number; height: number },
  camera: { z: number; fov: number },
  cloud: Pick<GlyphCloud, 'width' | 'height'>,
  fill: number = GLYPH_ANCHOR_FILL,
): GlyphPlacement | null {
  if (box.width <= 0 || box.height <= 0 || viewport.height <= 0) return null;
  if (cloud.width <= 0 || cloud.height <= 0) return null;
  const visibleHeight = 2 * camera.z * Math.tan(((camera.fov / 2) * Math.PI) / 180);
  const worldPerPx = visibleHeight / viewport.height;
  const pxPerUnit = Math.min((box.height * fill) / cloud.height, (box.width * fill) / cloud.width);
  const centerPxX = box.left + (cloud.width * pxPerUnit) / 2 - viewport.width / 2;
  const centerPxY = box.top + box.height / 2 - viewport.height / 2;
  return {
    x: centerPxX * worldPerPx,
    y: -centerPxY * worldPerPx,
    scale: pxPerUnit * worldPerPx,
    pxPerUnit,
  };
}

/** The text the particles spell: the anchor's own text, whitespace collapsed. */
export function glyphText(anchor: Element): string {
  return (anchor.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** The part of the document the glyphs read; tests pass a stub. */
export interface GlyphRoot {
  querySelector: (selectors: string) => Element | null;
  querySelectorAll: (selectors: string) => Iterable<Element>;
  documentElement: Pick<Element, 'hasAttribute'>;
}

export interface GlyphsOptions {
  loop: Pick<RenderLoop, 'subscribe'>;
  scene: Scene;
  camera: PerspectiveCamera;
  quality: Exclude<Quality, 'static'>;
  mobile: boolean;
  viewport: () => { width: number; height: number; margin?: number };
  /** The posed vortex particles: every flight starts in this disk. */
  vortex?: Object3D;
  /** `?intro=on|off` (dev and tests); `off` shows the text formed at once. */
  introOverride?: IntroOverride;
  /** Raster of the text; tests may inject one. */
  rasterize?: (text: string) => Promise<GlyphMask>;
  onError?: (error: unknown) => void;
  root?: GlyphRoot;
}

export interface GlyphsSnapshot {
  /** No anchor on the page, the cloud is being built, or the text is on screen. */
  state: 'none' | 'loading' | 'forming' | 'drawn';
  count: number;
}

export interface Glyphs {
  /** Call once per frame before rendering. */
  update: (frame: { pixelRatio: number; time: number }) => void;
  readonly snapshot: GlyphsSnapshot;
  dispose: () => void;
}

export function attachGlyphs(options: GlyphsOptions): Glyphs {
  const { loop, scene, camera, quality, mobile, viewport, vortex, onError } = options;
  const root: GlyphRoot = options.root ?? document;
  const rasterize = options.rasterize ?? ((text: string) => rasterizeText(text));
  const override = options.introOverride ?? null;

  let glyphs: GlyphPoints | null = null;
  let cloud: GlyphCloud | null = null;
  let builtText: string | null = null;
  let loadingText: string | null = null;
  let disposed = false;
  let anchorSeen: Element | null = null;
  let intro: FaceIntro | null = null;
  let state: GlyphsSnapshot['state'] = 'none';

  const build = (text: string): void => {
    loadingText = text;
    rasterize(text).then(
      (mask) => {
        if (disposed || loadingText !== text) return;
        const next = sampleMask(mask, glyphBudget(quality, mobile));
        if (next.count === 0) return;
        glyphs?.dispose();
        cloud = next;
        builtText = text;
        glyphs = createGlyphPoints(next);
        glyphs.points.renderOrder = GLYPH_RENDER_ORDER;
        glyphs.points.visible = false;
        if (vortex) {
          vortex.updateMatrixWorld();
          glyphs.setVortexFrame(new Matrix4().copy(vortex.matrixWorld));
        }
        scene.add(glyphs.points);
      },
      // No glyphs is fine: the anchor keeps its plain text.
      (error: unknown) => onError?.(error),
    );
  };

  const stop = loop.subscribe(
    ({ delta }) => {
      const anchor = root.querySelector(GLYPH_ANCHOR_SELECTOR);
      if (!anchor) {
        if (glyphs) glyphs.points.visible = false;
        anchorSeen = null;
        intro = null;
        state = 'none';
        return;
      }
      // A new anchor (a new visit to the page) plays the intro again.
      if (anchor !== anchorSeen) {
        anchorSeen = anchor;
        intro = createFaceIntro({ override, duration: GLYPH_LOOK.INTRO_DURATION_S });
      }
      const text = glyphText(anchor);
      if (text && text !== builtText && text !== loadingText) build(text);
      if (!glyphs || !cloud || builtText !== text || !intro) {
        state = 'loading';
        return;
      }
      intro.step(delta);
      const size = viewport();
      const box = anchor.getBoundingClientRect();
      const placement = boxOnScreen(box, size)
        ? placeGlyphs(box, size, { z: camera.position.z, fov: camera.fov }, cloud)
        : null;
      glyphs.points.visible = placement !== null;
      if (!placement) return;
      glyphs.points.position.set(placement.x, placement.y, 0);
      glyphs.points.scale.setScalar(placement.scale);
      glyphs.setPointPx(glyphPointPx(cloud.inkArea * placement.pxPerUnit ** 2, cloud.count));
      // The first frame on screen starts the intro.
      intro.begin();
      glyphs.setForm(intro.progress);
      // The animated opacity is read only while a transition runs, never on a still page.
      const opacity = root.documentElement.hasAttribute(TRANSITION_ATTRIBUTE)
        ? contentOpacityOf(anchor)
        : 1;
      glyphs.setDim(1 - opacity);

      const mark = intro.phase === 'playing' ? GLYPH_FORMING : GLYPH_DRAWN;
      state = mark;
      if (anchor.getAttribute(GLYPH_ANCHOR_ATTRIBUTE) !== mark) {
        anchor.setAttribute(GLYPH_ANCHOR_ATTRIBUTE, mark);
      }
    },
    { order: GLYPHS_ORDER },
  );

  return {
    update(frame) {
      if (glyphs?.points.visible) glyphs.update(frame);
    },
    get snapshot() {
      return { state, count: cloud?.count ?? 0 };
    },
    dispose() {
      disposed = true;
      stop();
      glyphs?.dispose();
      glyphs = null;
      // Without FX the anchor shows its own text again.
      for (const anchor of root.querySelectorAll(GLYPH_ANCHOR_SELECTOR)) {
        anchor.setAttribute(GLYPH_ANCHOR_ATTRIBUTE, '');
      }
    },
  };
}
