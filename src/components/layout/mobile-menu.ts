// Shared constants and pure helpers for the mobile menu (P1.LAY.05). Kept out of the component so
// the rules are unit-tested without rendering.
import { inLocale, type SiteLocale } from '@/lib/i18n';

/** id of the menu <dialog>; the header's toggle button points at it. */
export const MOBILE_MENU_ID = 'mobile-menu';

/** From this width the header shows the link list itself, so the menu cannot stay open (64em = 1024 px). */
export const MOBILE_MENU_DESKTOP_QUERY = '(min-width: 64em)';

/** Accessible names of the toggle and of the close button inside the menu. */
export const MOBILE_MENU_OPEN_LABEL = 'Open menu';
export const MOBILE_MENU_CLOSE_LABEL = 'Close menu';
/** Accessible name of the dialog, which has no visible title. */
export const MOBILE_MENU_LABEL = 'Menu';

export function mobileMenuLabels(locale: SiteLocale) {
  return inLocale(
    locale,
    { open: MOBILE_MENU_OPEN_LABEL, close: MOBILE_MENU_CLOSE_LABEL, menu: MOBILE_MENU_LABEL },
    { open: 'Otvorite meni', close: 'Zatvorite meni', menu: 'Meni' },
  );
}

/**
 * Should a click on a link inside the open menu close it? A plain left click navigates, so the
 * menu goes away (it also covers a link to the page the visitor is already on, where no page swap
 * would close it). A click that opens the link elsewhere (new tab, new window, download) leaves the
 * visitor on this page, so the menu stays.
 */
export function closesMenu(event: {
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}): boolean {
  if (event.defaultPrevented || event.button !== 0) return false;
  return !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
}
