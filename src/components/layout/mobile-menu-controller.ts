// Behavior of the mobile menu (P1.LAY.05) on top of the Modal controller. The menu is a native
// <dialog>, so showModal() gives the top layer, the inert page and Esc; modal-controller.ts adds
// the focus trap, focus return and scroll lock, and opens it from the toggle's data-modal-open.
// What is left here:
// - aria-expanded on the toggle always follows the dialog, however it was opened or closed,
// - a click on a link closes the menu,
// - the menu closes when the window grows to the desktop header.
//
// The header is rendered again on every navigation, so everything starts and stops per page.

import { MODAL_OPEN_ATTR } from '@/components/ui/modal';
import { closeModal, installModalTriggers } from '@/components/ui/modal-controller';
import { onPage } from '@/lib/lifecycle';

import { closesMenu, MOBILE_MENU_DESKTOP_QUERY, MOBILE_MENU_ID } from './mobile-menu';

function start(): (() => void) | undefined {
  const dialog = document.getElementById(MOBILE_MENU_ID);
  const toggle = document.querySelector(`[${MODAL_OPEN_ATTR}="${MOBILE_MENU_ID}"]`);
  if (!(dialog instanceof HTMLDialogElement) || !toggle) return undefined;

  const sync = (): void => {
    toggle.setAttribute('aria-expanded', String(dialog.open));
  };
  // The `open` attribute is the one source of truth, and it changes on every path (toggle, X,
  // Esc, link, resize, page swap).
  const observer = new MutationObserver(sync);
  observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
  sync();

  const onClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('a[href]')) return;
    if (closesMenu(event)) closeModal(dialog);
  };
  dialog.addEventListener('click', onClick);

  const desktop = window.matchMedia(MOBILE_MENU_DESKTOP_QUERY);
  const onDesktop = (): void => {
    if (desktop.matches && dialog.open) closeModal(dialog);
  };
  desktop.addEventListener('change', onDesktop);

  return () => {
    observer.disconnect();
    dialog.removeEventListener('click', onClick);
    desktop.removeEventListener('change', onDesktop);
  };
}

// Modal.astro installs the delegated trigger listener, but a page without a Modal never loads it.
installModalTriggers(document);
onPage(start);
