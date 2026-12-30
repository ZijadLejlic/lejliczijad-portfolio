// Shared names for the larger view of case-study screenshots (P4.REF.12): Screenshot.astro renders
// the links, Lightbox.astro the dialog, lightbox-controller.ts connects them.

export const LIGHTBOX_ID = 'lightbox';

/** On the screenshot link: size of the large file, so the dialog has its size before it loads. */
export const LIGHTBOX_WIDTH_ATTR = 'data-lightbox-width';
export const LIGHTBOX_HEIGHT_ATTR = 'data-lightbox-height';

/** Inside the dialog: the element that receives the image. */
export const LIGHTBOX_VIEW_ATTR = 'data-lightbox-view';

/** On the image: how it is sized on a wide screen, see lightboxFit(). */
export const LIGHTBOX_FIT_ATTR = 'data-lightbox-fit';

/** Below this width / height, a landscape screenshot fitted to the screen height gets too small. */
const WIDE_RATIO = 1.5;

/**
 * `screen`: the whole image fits on the screen (wide screenshots and phone screens). `width`: the
 * image takes the available width and scrolls; an almost square screenshot fitted to the height of
 * a laptop would be smaller than it already is on the page.
 */
export function lightboxFit(width: number, height: number): 'screen' | 'width' {
  const ratio = width / height;
  return ratio >= 1 && ratio < WIDE_RATIO ? 'width' : 'screen';
}

/** Widest file offered; sources are at most a little larger. */
export const LIGHTBOX_MAX_WIDTH = 2000;
