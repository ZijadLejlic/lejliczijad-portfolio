// Page lock for touch screens (P1.FACE.16, tech.md §7.6). A finger scrolls the page in the browser's
// own process, ahead of our frames. A fixed canvas then shows the head, the project pictures and
// the button ring where the page was a frame or two ago: they shake against the text. Locked, the
// canvas is a part of the page: it scrolls with it on its own, and each frame only moves it back
// over the screen, in step with what is drawn on it.
//
// Between two frames the canvas is then off by the way the page has scrolled, which on a fast flick
// is more than 100 px. So it also reaches a quarter of a screen past the screen's top and bottom,
// and what is about to scroll in is already drawn there (drawPastScreen). Otherwise a picture coming
// in from the top on the way back up would be cut off and jump into place.
//
// What stands still on the screen while the page scrolls (the flight through the vortex) would shake
// for the same reason, so for that time the canvas is fixed to the screen after all.
//
// The canvas may hang over the end of the page, so FxCanvas.astro clips it; without that the page
// would grow with every frame.

import { ShaderMaterial, type Mesh, type Object3D, type Scene } from 'three';

import { FX_PAGE_LOCK_ATTRIBUTE } from '@/components/layout/fx-canvas';

/** How far the locked canvas reaches past the screen, up and down (FxCanvas.astro: 25lvh). */
export const PAGE_LOCK_MARGIN = 0.25;
/** Scroll events move the canvas only when no frame has done it for this long. */
const IDLE_MS = 250;

export interface PageLock {
  /**
   * Puts the canvas over the screen. Call it in the frame that draws, before drawing.
   * `still`: what is drawn now stands still on the screen.
   */
  update: (still?: boolean) => void;
  dispose: () => void;
}

const NOT_LOCKED: PageLock = { update: () => undefined, dispose: () => undefined };

export type PageLockCanvas = Pick<HTMLElement, 'setAttribute' | 'removeAttribute'> & {
  style: Pick<CSSStyleDeclaration, 'transform'>;
};

export type PageLockView = Pick<Window, 'scrollY' | 'addEventListener' | 'removeEventListener'>;

export function attachPageLock(
  canvas: PageLockCanvas,
  touch: boolean,
  view: PageLockView = window,
  now: () => number = () => performance.now(),
): PageLock {
  // With a mouse, smooth scrolling moves the page inside our own frames, so nothing lags.
  if (!touch) return NOT_LOCKED;

  let mode = '';
  let place = '';
  let movedAt = -Infinity;
  const move = (still: boolean): void => {
    const nextMode = still ? 'screen' : 'page';
    if (nextMode !== mode) canvas.setAttribute(FX_PAGE_LOCK_ATTRIBUTE, (mode = nextMode));
    const nextPlace = still ? '' : `translate3d(0, ${view.scrollY}px, 0)`;
    if (nextPlace !== place) canvas.style.transform = place = nextPlace;
  };
  // While the loop is paused nobody draws, but a canvas left behind would count as off screen and
  // keep the loop paused (loop.ts). While it runs, only the frame that draws may move the canvas.
  const onScroll = (): void => {
    if (now() - movedAt > IDLE_MS) move(mode === 'screen');
  };
  move(false);
  view.addEventListener('scroll', onScroll, { passive: true });

  return {
    update(still = false) {
      movedAt = now();
      move(still);
    },
    dispose() {
      view.removeEventListener('scroll', onScroll);
      canvas.removeAttribute(FX_PAGE_LOCK_ATTRIBUTE);
      canvas.style.transform = '';
    },
  };
}

/** Adds the margin to a vertex shader: its picture of the screen stays as large as it was. */
export function shrinkToScreen(vertexShader: string): string {
  const end = vertexShader.lastIndexOf('}');
  return `${vertexShader.slice(0, end)}  gl_Position.y /= ${(1 + 2 * PAGE_LOCK_MARGIN).toFixed(4)};\n}`;
}

const shrunk = new WeakSet<ShaderMaterial>();

/** Adds the margin to the materials of one object; a material that already has it stays as it is. */
export function drawObjectPastScreen(root: Object3D): void {
  root.traverse((object) => {
    const { material } = object as Partial<Mesh>;
    if (!(material instanceof ShaderMaterial)) return;
    // The camera only knows the screen.
    object.frustumCulled = false;
    if (shrunk.has(material)) return;
    shrunk.add(material);
    material.vertexShader = shrinkToScreen(material.vertexShader);
  });
}

/**
 * Every effect places itself on a canvas as large as the screen. This keeps that true on the taller
 * canvas of a touch screen, for whatever is added to the scene from now on. A material that is put
 * on an object later needs drawObjectPastScreen() before it compiles.
 */
export function drawPastScreen(scene: Scene): void {
  scene.addEventListener('childadded', ({ child }: { child: Object3D }) => {
    drawObjectPastScreen(child);
  });
}
