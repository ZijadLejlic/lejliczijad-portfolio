// Which project the Home work section shows (P1.HOME.13, P1.FX.25). A row that is hovered
// or focused always wins. While the canvas draws the pictures, scrolling through the section also
// goes through the projects; the scroll itself stays native and is never held.
import { PICTURE_ATTRIBUTE, PICTURE_LIVE } from '@/fx/pictures/anchor';

/**
 * The middle of the block passes these lines (shares of the viewport height) while the projects take
 * turns, each for an equal part of the way. The picture is on screen the whole time.
 */
export const PROJECT_LINES = { FIRST: 0.8, LAST: 0.2 } as const;

/** Index of the project for a block whose middle is `middle` px below the top of the viewport. */
export function projectAtScroll(middle: number, viewportHeight: number, count: number): number {
  const { FIRST, LAST } = PROJECT_LINES;
  const passed = (FIRST - middle / Math.max(1, viewportHeight)) / (FIRST - LAST);
  return Math.min(Math.max(Math.floor(passed * count), 0), Math.max(count - 1, 0));
}

/** Keeps the selected row and its picture in step until `signal` aborts. */
export function followWorkPreview(signal: AbortSignal): void {
  const list = document.querySelector('[data-selected-work]');
  const preview = document.querySelector('[data-orbit="work"]');

  if (!list || !preview) return;
  const links = [...list.querySelectorAll('a')];

  // The hero link can jump past the browser's lazy-load threshold in a single frame.
  const jump = document.querySelector(`a[href="#${list.id}"]`);
  const warmCovers = () => {
    for (const image of list.querySelectorAll<HTMLImageElement>('.featured img.current')) {
      if (!image.complete) image.loading = 'eager';
    }
  };
  for (const event of ['pointerdown', 'focus', 'click']) {
    jump?.addEventListener(event, warmCovers, { signal, once: true });
  }

  for (const image of list.querySelectorAll<HTMLImageElement>('.featured img')) {
    const ready = () =>
      image.toggleAttribute('data-ready', image.complete && image.naturalWidth > 0);
    image.addEventListener('load', ready, { signal });
    image.addEventListener('error', ready, { signal });
    ready();
  }

  const select = (index: number): void => {
    links.forEach((link, i) => link.toggleAttribute('data-active', i === index));
  };

  signal.addEventListener(
    'abort',
    () => {
      select(0);
      for (const link of links) link.toggleAttribute('data-detail', false);
    },
    { once: true },
  );

  let hovered: number | undefined;
  let focused: number | undefined;
  const sync = () => {
    const detail = focused ?? hovered;
    links.forEach((link, i) => link.toggleAttribute('data-detail', i === detail));
    if (detail !== undefined) select(detail);
  };
  links.forEach((link, i) => {
    link.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch') return;
        hovered = i;
        sync();
      },
      { signal },
    );
    link.addEventListener(
      'pointerleave',
      () => {
        if (hovered === i) hovered = undefined;
        sync();
      },
      { signal },
    );
    link.addEventListener(
      'focus',
      () => {
        focused = i;
        sync();
      },
      { signal },
    );
    link.addEventListener(
      'blur',
      () => {
        focused = undefined;
        sync();
      },
      { signal },
    );
  });

  const follow = (): void => {
    if (
      hovered !== undefined ||
      focused !== undefined ||
      preview.getAttribute(PICTURE_ATTRIBUTE) !== PICTURE_LIVE
    )
      return;
    const { top, height } = preview.getBoundingClientRect();
    select(projectAtScroll(top + height / 2, window.innerHeight, links.length));
  };
  window.addEventListener('scroll', follow, { signal, passive: true });
}
