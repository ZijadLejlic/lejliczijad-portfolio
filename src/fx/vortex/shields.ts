// Text shields on the vortex canvas (P1.FX.12, tech.md §7.3). After the particles are drawn, one
// instanced quad per visible `[data-fx-shield]` block writes a grey ceiling with the MIN blend
// equation, so no pixel behind the text can be brighter than its tone allows, however many
// particles overlap there. The ceiling eases back to full brightness over a 48 px feather, so the
// vortex fades around text instead of being cut out.
//
// The DOM side (which blocks, where) is `createShieldTracker()`; it reads the boxes once per frame,
// in the same frame the vortex is drawn, so text and ceiling never drift apart. The box is the
// block's content (its text and inline children), not the element: a heading is a full-width block
// even when its text is two words, and shielding the whole line would cut a dark band through the
// vortex (and the hero face) next to it.

import {
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MinEquation,
  ShaderMaterial,
  Vector2,
} from 'three';

import {
  FX_SHIELD_ATTRIBUTE,
  FX_SHIELD_SELECTOR,
  SHIELD_FEATHER_PX,
  SHIELD_PAD_PX,
  SHIELD_TONES,
  parseShieldTone,
  shieldCeiling,
  type ShieldTone,
} from '@/lib/fx-shield';

import fragmentShader from '../shaders/shield.frag.glsl?raw';
import vertexShader from '../shaders/shield.vert.glsl?raw';

/** Element box in CSS px of the viewport, and the framebuffer ceiling of its tone. */
export interface ShieldRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  ceiling: number;
}

export interface ViewportSize {
  width: number;
  height: number;
  /** How far the canvas reaches past the viewport, up and down (page-lock.ts). */
  margin?: number;
}

/** Drawn after the particles (renderOrder 0), so MIN applies to the finished vortex. */
export const SHIELD_RENDER_ORDER = 10;
/** How far outside the viewport a block still matters: its pad and feather reach in. */
export const SHIELD_REACH_PX = SHIELD_PAD_PX + SHIELD_FEATHER_PX;
const INITIAL_CAPACITY = 32;

const CEILINGS: Readonly<Record<ShieldTone, number>> = Object.fromEntries(
  SHIELD_TONES.map((tone) => [tone, shieldCeiling(tone)]),
) as Record<ShieldTone, number>;

export interface ShieldBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function isEmptyBox(box: ShieldBox): boolean {
  return box.right <= box.left || box.bottom <= box.top;
}

/**
 * The area a block needs shielded: the box of its content (text and child boxes) when it has any,
 * else the element box (a block whose content takes no space, e.g. an icon drawn with CSS).
 */
export function shieldBox(element: ShieldBox, content: ShieldBox | null): ShieldBox {
  return content && !isEmptyBox(content) ? content : element;
}

function reachesViewport(box: ShieldBox, viewport: ViewportSize): boolean {
  const reach = SHIELD_REACH_PX + (viewport.margin ?? 0);
  return (
    !isEmptyBox(box) &&
    box.right >= -SHIELD_REACH_PX &&
    box.left <= viewport.width + SHIELD_REACH_PX &&
    box.bottom >= -reach &&
    box.top <= viewport.height + reach
  );
}

/**
 * Keeps the boxes that can touch the viewport and attaches their ceiling. Empty boxes (display:
 * none, a closed dialog) are dropped. Pure, so the selection is unit-tested without a DOM.
 */
export function selectShieldRects(
  blocks: readonly { box: ShieldBox; tone: ShieldTone }[],
  viewport: ViewportSize,
): ShieldRect[] {
  const rects: ShieldRect[] = [];
  for (const { box, tone } of blocks) {
    if (!reachesViewport(box, viewport)) continue;
    // Copied field by field: a DOMRect keeps them as prototype getters, which a spread drops.
    rects.push({
      left: box.left,
      top: box.top,
      right: box.right,
      bottom: box.bottom,
      ceiling: CEILINGS[tone],
    });
  }
  return rects;
}

export interface ShieldTracker {
  /** Boxes of the shielded blocks near the viewport, read now. */
  collect: (viewport: ViewportSize) => ShieldRect[];
  dispose: () => void;
}

/**
 * Finds `[data-fx-shield]` blocks and reads their boxes on demand. The list is refreshed whenever
 * the DOM changes (navigation swaps the page, islands render later); the boxes are read on every
 * `collect()`, because scrolling moves them without a DOM change. The element box culls first, so
 * the content box (a Range over the block, which walks its line boxes) is only read for blocks
 * near the viewport.
 */
export function createShieldTracker(root: Document = document): ShieldTracker {
  let blocks: { element: Element; tone: ShieldTone; range: Range }[] = [];
  let dirty = true;
  const observer = new MutationObserver(() => {
    dirty = true;
  });
  // The document element, not body: a view transition swaps the body element itself.
  observer.observe(root.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [FX_SHIELD_ATTRIBUTE],
  });

  return {
    collect(viewport) {
      if (dirty) {
        dirty = false;
        blocks = Array.from(root.querySelectorAll(FX_SHIELD_SELECTOR), (element) => {
          const range = root.createRange();
          range.selectNodeContents(element);
          return {
            element,
            tone: parseShieldTone(element.getAttribute(FX_SHIELD_ATTRIBUTE)),
            range,
          };
        });
      }
      const near: { box: ShieldBox; tone: ShieldTone }[] = [];
      for (const { element, tone, range } of blocks) {
        const box = element.getBoundingClientRect();
        if (!reachesViewport(box, viewport)) continue;
        near.push({ box: shieldBox(box, range.getBoundingClientRect()), tone });
      }
      return selectShieldRects(near, viewport);
    },
    dispose() {
      observer.disconnect();
      blocks = [];
    },
  };
}

function createGeometry(capacity: number): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const rect = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const ceiling = new InstancedBufferAttribute(new Float32Array(capacity), 1);
  rect.setUsage(DynamicDrawUsage);
  ceiling.setUsage(DynamicDrawUsage);
  geometry.setAttribute('aRect', rect);
  geometry.setAttribute('aCeiling', ceiling);
  geometry.instanceCount = 0;
  return geometry;
}

export interface ShieldLayer {
  /** Add this to the vortex scene; it ignores the camera and draws in screen space. */
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** Call once per frame before rendering. */
  update: (rects: readonly ShieldRect[], viewport: ViewportSize) => void;
  dispose: () => void;
}

export function createShieldLayer(): ShieldLayer {
  const material = new ShaderMaterial({
    uniforms: {
      uViewport: { value: new Vector2(1, 1) },
      uPad: { value: SHIELD_PAD_PX },
      uFeather: { value: SHIELD_FEATHER_PX },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // CSS px run y-down, so the quad reaches clip space mirrored; never cull it.
    side: DoubleSide,
    // MIN ignores the blend factors: framebuffer = min(framebuffer, ceiling), per channel.
    blending: CustomBlending,
    blendEquation: MinEquation,
    blendEquationAlpha: MinEquation,
  });

  let capacity = INITIAL_CAPACITY;
  const mesh = new Mesh(createGeometry(capacity), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = SHIELD_RENDER_ORDER;
  mesh.visible = false;

  return {
    mesh,
    update(rects, viewport) {
      if (rects.length > capacity) {
        while (capacity < rects.length) capacity *= 2;
        mesh.geometry.dispose();
        mesh.geometry = createGeometry(capacity);
      }
      const rect = mesh.geometry.getAttribute('aRect') as InstancedBufferAttribute;
      const ceiling = mesh.geometry.getAttribute('aCeiling') as InstancedBufferAttribute;
      // Compare at buffer precision. DOM coordinates and tone ceilings are doubles.
      let moved = false;
      let recolored = false;
      rects.forEach((r, i) => {
        if (
          rect.getX(i) !== Math.fround(r.left) ||
          rect.getY(i) !== Math.fround(r.top) ||
          rect.getZ(i) !== Math.fround(r.right) ||
          rect.getW(i) !== Math.fround(r.bottom)
        ) {
          rect.setXYZW(i, r.left, r.top, r.right, r.bottom);
          moved = true;
        }
        if (ceiling.getX(i) !== Math.fround(r.ceiling)) {
          ceiling.setX(i, r.ceiling);
          recolored = true;
        }
      });
      if (moved) rect.needsUpdate = true;
      if (recolored) ceiling.needsUpdate = true;
      mesh.geometry.instanceCount = rects.length;
      mesh.visible = rects.length > 0;
      (material.uniforms['uViewport']?.value as Vector2).set(
        Math.max(viewport.width, 1),
        Math.max(viewport.height, 1),
      );
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      mesh.removeFromParent();
    },
  };
}
