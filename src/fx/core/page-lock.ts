// Page lock for touch screens (P1.FACE.16, tech.md §7.6). A finger scrolls the page in the browser's
// own process, ahead of our frames. A fixed canvas then shows the head, the project pictures and
// the button ring where the page was a frame or two ago: they shake against the text, most of all
// on a fast scroll back up. Locked, the canvas is a part of the page: it scrolls with it on its own,
// and each frame only moves it back over the screen, in step with what is drawn on it.
//
// The canvas may hang over the end of the page, so FxCanvas.astro clips it; without that the page
// would grow with every frame.

import { FX_PAGE_LOCK_ATTRIBUTE } from '@/components/layout/fx-canvas';

export interface PageLock {
  /** Puts the canvas over the screen. Call it in the frame that draws, before drawing. */
  update: () => void;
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
): PageLock {
  // With a mouse, smooth scrolling moves the page inside our own frames, so nothing lags.
  if (!touch) return NOT_LOCKED;

  let at: number | null = null;
  const update = (): void => {
    if (view.scrollY === at) return;
    at = view.scrollY;
    canvas.style.transform = `translate3d(0, ${at}px, 0)`;
  };
  canvas.setAttribute(FX_PAGE_LOCK_ATTRIBUTE, '');
  update();
  // While the loop is paused nobody draws, but a canvas left behind would count as off screen and
  // keep the loop paused (loop.ts).
  view.addEventListener('scroll', update, { passive: true });

  return {
    update,
    dispose() {
      view.removeEventListener('scroll', update);
      canvas.removeAttribute(FX_PAGE_LOCK_ATTRIBUTE);
      canvas.style.transform = '';
    },
  };
}
