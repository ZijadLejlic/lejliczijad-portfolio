// Which project the Home work section shows (P1.HOME.13, P1.FX.25). A row that is hovered, touched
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
  const block = preview?.parentElement;
  if (!list || !preview || !block) return;
  const links = [...list.querySelectorAll('a')];
  const images = [...preview.querySelectorAll('img')];

  const select = (index: number): void => {
    links.forEach((link, i) => link.toggleAttribute('data-active', i === index));
    images.forEach((image, i) => image.classList.toggle('current', i === index));
  };

  let hovered = false;
  let focused = false;
  links.forEach((link, i) => {
    link.addEventListener(
      'pointerenter',
      () => {
        hovered = true;
        select(i);
      },
      { signal },
    );
    // A finger that starts to scroll leaves the row as well, so the scroll takes over again.
    link.addEventListener('pointerleave', () => (hovered = false), { signal });
    link.addEventListener(
      'focus',
      () => {
        focused = true;
        select(i);
      },
      { signal },
    );
    link.addEventListener('blur', () => (focused = false), { signal });
  });

  const follow = (): void => {
    if (hovered || focused || preview.getAttribute(PICTURE_ATTRIBUTE) !== PICTURE_LIVE) return;
    const { top, height } = block.getBoundingClientRect();
    select(projectAtScroll(top + height / 2, window.innerHeight, links.length));
  };
  window.addEventListener('scroll', follow, { signal, passive: true });
}
