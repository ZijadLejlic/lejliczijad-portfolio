// Behaviour of TestimonialSlider (P1.DS.15). The row already scrolls and snaps natively. On every
// page load this shows the bar (Previous and Next buttons plus the position text) for rows whose
// slides do not all fit, keeps the buttons and the text in step with the scroll position, and
// scrolls one card per press. Nothing moves on its own.
//
// Button clicks are delegated on the document once per visit, so sliders added by a view
// transition work without re-initialising; the per-slider scroll and resize listeners are
// started per page by `onPage()` and removed before the page is swapped out.

import { documentLocale } from '@/lib/i18n';
import { onPage } from '@/lib/lifecycle';

import {
  SLIDER_ATTR,
  SLIDER_BAR_ATTR,
  SLIDER_NEXT_ATTR,
  SLIDER_PREV_ATTR,
  SLIDER_SLIDE_ATTR,
  SLIDER_STATE_ATTR,
  SLIDER_STATUS_ATTR,
  SLIDER_TRACK_ATTR,
  overflows,
  scrollEdges,
  statusText,
  targetSlide,
  visibleRange,
  type SlideBox,
} from './testimonial';

const ROOT_SELECTOR = `[${SLIDER_ATTR}]`;
const TRACK_SELECTOR = `[${SLIDER_TRACK_ATTR}]`;
const SLIDE_SELECTOR = `[${SLIDER_SLIDE_ATTR}]`;
const BAR_SELECTOR = `[${SLIDER_BAR_ATTR}]`;
const STATUS_SELECTOR = `[${SLIDER_STATUS_ATTR}]`;
const PREV_SELECTOR = `[${SLIDER_PREV_ATTR}]`;
const NEXT_SELECTOR = `[${SLIDER_NEXT_ATTR}]`;

const installed = new WeakSet<Document>();

function slideBoxes(track: HTMLElement): SlideBox[] {
  return Array.from(track.querySelectorAll<HTMLElement>(SLIDE_SELECTOR), (slide) => ({
    left: slide.offsetLeft,
    width: slide.offsetWidth,
  }));
}

function setDisabled(button: HTMLElement | null, disabled: boolean): void {
  // aria-disabled, not `disabled`: a button that disables itself under the focus drops the focus.
  if (disabled) button?.setAttribute('aria-disabled', 'true');
  else button?.removeAttribute('aria-disabled');
}

/** Brings the bar, the buttons and the position text in line with the track. */
export function updateSlider(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>(TRACK_SELECTOR);
  const bar = root.querySelector<HTMLElement>(BAR_SELECTOR);
  if (!track || !bar) return;

  const scrollable = overflows(track.clientWidth, track.scrollWidth);
  bar.hidden = !scrollable;
  root.setAttribute(SLIDER_STATE_ATTR, scrollable ? 'interactive' : 'static');
  if (!scrollable) return;

  const edges = scrollEdges(track.scrollLeft, track.clientWidth, track.scrollWidth);
  setDisabled(root.querySelector<HTMLElement>(PREV_SELECTOR), edges.atStart);
  setDisabled(root.querySelector<HTMLElement>(NEXT_SELECTOR), edges.atEnd);

  const slides = slideBoxes(track);
  const status = root.querySelector<HTMLElement>(STATUS_SELECTOR);
  if (!status) return;
  const range = visibleRange(slides, track.scrollLeft, track.clientWidth);
  const text = statusText(range, slides.length, documentLocale());
  // Only on a change: rewriting the same text makes a live region speak again.
  if (status.textContent !== text) status.textContent = text;
}

/** Scrolls one card in `direction`; a press at either end does nothing. */
export function step(root: HTMLElement, direction: -1 | 1): void {
  const track = root.querySelector<HTMLElement>(TRACK_SELECTOR);
  if (!track) return;
  const slides = slideBoxes(track);
  const target = slides[targetSlide(slides, track.scrollLeft, direction)];
  if (!target) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({ left: target.left, behavior: reduced ? 'auto' : 'smooth' });
}

function onClick(event: MouseEvent): void {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>(`${PREV_SELECTOR}, ${NEXT_SELECTOR}`);
  const root = button?.closest<HTMLElement>(ROOT_SELECTOR);
  if (!button || !root || button.getAttribute('aria-disabled') === 'true') return;
  step(root, button.hasAttribute(SLIDER_PREV_ATTR) ? -1 : 1);
}

function enhance(root: HTMLElement): () => void {
  const track = root.querySelector<HTMLElement>(TRACK_SELECTOR);
  if (!track) return () => undefined;

  let frame = 0;
  const schedule = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      updateSlider(root);
    });
  };

  track.addEventListener('scroll', schedule, { passive: true });
  // The row is resized by the window, and fonts or images can change a slide's width after load.
  const observer = new ResizeObserver(schedule);
  observer.observe(track);
  updateSlider(root);

  return () => {
    track.removeEventListener('scroll', schedule);
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
  };
}

export function installTestimonialSliders(doc: Document = document): void {
  if (installed.has(doc)) return;
  installed.add(doc);
  doc.addEventListener('click', onClick);

  onPage(() => {
    const cleanups = Array.from(doc.querySelectorAll<HTMLElement>(ROOT_SELECTOR), enhance);
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  });
}
