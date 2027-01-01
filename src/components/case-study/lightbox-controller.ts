// Opens a screenshot link in the page's Lightbox dialog instead of leaving the page (P4.REF.12).
// One delegated listener per document; a view transition keeps the document, so later pages need no
// setup. Focus trap, Esc, focus return and scroll lock come from modal-controller.ts.

import { closeAllModals, openModal } from '@/components/ui/modal-controller';

import {
  LIGHTBOX_FIT_ATTR,
  LIGHTBOX_HEIGHT_ATTR,
  LIGHTBOX_ID,
  LIGHTBOX_VIEW_ATTR,
  LIGHTBOX_WIDTH_ATTR,
  lightboxFit,
} from './lightbox';

const installed = new WeakSet<Document>();

function onClick(event: MouseEvent): void {
  // A new tab or a download stays the browser's business.
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const link = target.closest<HTMLAnchorElement>(`a[${LIGHTBOX_WIDTH_ATTR}]`);
  if (!link) return;
  const dialog = link.ownerDocument.getElementById(LIGHTBOX_ID);
  const view = dialog?.querySelector<HTMLElement>(`[${LIGHTBOX_VIEW_ATTR}]`);
  if (!(dialog instanceof HTMLDialogElement) || !view) return;

  event.preventDefault();
  const width = Number(link.getAttribute(LIGHTBOX_WIDTH_ATTR));
  const height = Number(link.getAttribute(LIGHTBOX_HEIGHT_ATTR));
  const image = link.ownerDocument.createElement('img');
  image.className = 'lightbox__image';
  image.alt = link.querySelector('img')?.alt ?? '';
  image.width = width;
  image.height = height;
  image.setAttribute(LIGHTBOX_FIT_ATTR, lightboxFit(width, height));
  image.style.setProperty('--lightbox-width', `${width}px`);
  image.style.setProperty('--lightbox-ratio', String(width / height));
  image.src = link.href;
  view.replaceChildren(image);
  view.scrollTo(0, 0);
  openModal(dialog, link);
}

export function installLightbox(doc: Document): void {
  if (installed.has(doc)) return;
  installed.add(doc);
  doc.addEventListener('click', onClick);
  // The scroll lock must not outlive its page.
  doc.addEventListener('astro:before-swap', closeAllModals);
}
