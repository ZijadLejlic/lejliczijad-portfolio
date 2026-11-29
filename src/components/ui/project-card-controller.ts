// Hover preview for ProjectCard (P1.DS.14). The <video> has no `src` until a preview is allowed
// (project-card.ts `previewAllowed`) and the pointer or keyboard focus reaches the card, so touch
// devices and reduced-motion visitors never download it. One delegated set of listeners per
// document, so cards added by view transitions work without re-initialising.

import {
  PROJECT_CARD_PREVIEW_ATTR,
  PROJECT_CARD_ROOT_ATTR,
  PROJECT_CARD_VIDEO_ATTR,
  previewAllowed,
} from './project-card';

const CARD_SELECTOR = `[${PROJECT_CARD_ROOT_ATTR}]`;
const VIDEO_SELECTOR = `video[${PROJECT_CARD_VIDEO_ATTR}]`;

const installed = new WeakSet<Document>();

function cardOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(CARD_SELECTOR) : null;
}

/** Starts the card's preview if allowed. A rejected play() (autoplay policy) just leaves the image. */
export function startPreview(card: HTMLElement): void {
  const video = card.querySelector<HTMLVideoElement>(VIDEO_SELECTOR);
  if (!video || !previewAllowed(card.ownerDocument.defaultView ?? window)) return;
  const src = video.dataset.src;
  if (!video.getAttribute('src') && src) video.setAttribute('src', src);
  void video.play().catch(() => undefined);
}

/** Pauses and rewinds, so the next hover starts from the first frame. */
export function stopPreview(card: HTMLElement): void {
  const video = card.querySelector<HTMLVideoElement>(VIDEO_SELECTOR);
  if (!video) return;
  video.pause();
  if (video.readyState > 0) video.currentTime = 0;
  card.removeAttribute(PROJECT_CARD_PREVIEW_ATTR);
}

export function installProjectCards(doc: Document): void {
  if (installed.has(doc)) return;
  installed.add(doc);

  doc.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    const card = cardOf(event.target);
    if (card && card !== cardOf(event.relatedTarget)) startPreview(card);
  });

  doc.addEventListener('pointerout', (event) => {
    if (event.pointerType !== 'mouse') return;
    const card = cardOf(event.target);
    if (card && card !== cardOf(event.relatedTarget)) stopPreview(card);
  });

  // Keyboard users get the same preview as mouse users; a mouse click's focus does not trigger it.
  doc.addEventListener('focusin', (event) => {
    const card = cardOf(event.target);
    if (card && event.target instanceof Element && event.target.matches(':focus-visible')) {
      startPreview(card);
    }
  });

  doc.addEventListener('focusout', (event) => {
    const card = cardOf(event.target);
    if (card && card !== cardOf(event.relatedTarget)) stopPreview(card);
  });

  // Media events do not bubble, so they are caught in the capture phase.
  doc.addEventListener(
    'playing',
    (event) => {
      if (!(event.target instanceof HTMLVideoElement)) return;
      cardOf(event.target)?.setAttribute(PROJECT_CARD_PREVIEW_ATTR, 'playing');
    },
    true,
  );

  doc.addEventListener('astro:before-swap', () => {
    for (const card of doc.querySelectorAll<HTMLElement>(CARD_SELECTOR)) stopPreview(card);
  });
}
