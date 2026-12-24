// Draws the Home service icons (P1.HOME.14, tech.md §8): all of them once, when the list first
// scrolls into view, and one again each time its row opens. Web Animations rather than CSS, so the
// page never depends on this script to show an icon, and an ended animation leaves no styles.

import { onPage } from '@/lib/lifecycle';
import { MOTION_ALLOWED_QUERY, startsBelowFold } from '@/lib/motion';

import {
  DRAW_DURATION_MS,
  DRAW_EASING,
  DRAW_ICON_ATTRIBUTE,
  DRAW_ROOT_MARGIN,
  drawKeyframes,
  entryDelayMs,
} from './service-icons';

let installed = false;

function drawIcon(row: Element, delay = 0): Animation[] {
  const shapes = row.querySelectorAll<SVGGeometryElement>(`[${DRAW_ICON_ATTRIBUTE}] > *`);
  return Array.from(shapes, (shape) =>
    shape.animate(drawKeyframes(shape.getTotalLength()), {
      duration: DRAW_DURATION_MS,
      delay,
      easing: DRAW_EASING,
      fill: 'backwards',
    }),
  );
}

function setupPage(): (() => void) | undefined {
  const list = document.querySelector<HTMLElement>('[data-services]');
  if (!list) return undefined;

  const motion = window.matchMedia(MOTION_ALLOWED_QUERY);
  const rows = Array.from(list.querySelectorAll('details'));
  const drawings = new Map<Element, Animation[]>();
  let waiting = false;

  const finishAll = (): void => {
    waiting = false;
    for (const animation of [...drawings.values()].flat()) animation.finish();
  };

  const entry = new IntersectionObserver(
    (entries) => {
      if (!entries.some((item) => item.isIntersecting)) return;
      entry.disconnect();
      if (!waiting) return;
      waiting = false;
      for (const animation of [...drawings.values()].flat()) animation.play();
    },
    { rootMargin: DRAW_ROOT_MARGIN },
  );

  // Same rule as the scroll reveals: an icon the visitor can already see is not blanked to redraw.
  if (motion.matches && startsBelowFold(list.getBoundingClientRect().top, window.innerHeight)) {
    waiting = true;
    rows.forEach((row, index) => {
      const animations = drawIcon(row, entryDelayMs(index, rows.length));
      for (const animation of animations) animation.pause();
      drawings.set(row, animations);
    });
    entry.observe(list);
  }

  // Not the `toggle` event: it also fires for the row that is open in the HTML.
  const opened = new MutationObserver((records) => {
    if (waiting || !motion.matches) return;
    for (const { target } of records) {
      if (!(target instanceof HTMLDetailsElement) || !target.open) continue;
      for (const animation of drawings.get(target) ?? []) animation.cancel();
      drawings.set(target, drawIcon(target));
    }
  });
  for (const row of rows) opened.observe(row, { attributeFilter: ['open'] });

  const onMotionChange = (): void => {
    if (!motion.matches) finishAll();
  };
  motion.addEventListener('change', onMotionChange);
  // Print shows the whole page, so nothing may still be waiting for its entry.
  window.addEventListener('beforeprint', finishAll);

  return () => {
    entry.disconnect();
    opened.disconnect();
    motion.removeEventListener('change', onMotionChange);
    window.removeEventListener('beforeprint', finishAll);
    for (const animation of [...drawings.values()].flat()) animation.cancel();
  };
}

/** Registers the page lifecycle once per visit; later calls do nothing. */
export function installServiceIcons(): void {
  if (installed) return;
  installed = true;
  onPage(setupPage);
}
