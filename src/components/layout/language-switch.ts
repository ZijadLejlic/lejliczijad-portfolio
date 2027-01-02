// Keeps what the visitor chose when they change the language (P6.REF.38, A2). The calculator and the
// Work filter keep their state in the URL, but the language links are static HTML without it, so the
// page that owns the state adds it to the link at the moment it is used. Without JavaScript the
// links still lead to the same page in the other language.
import { splitLocale } from '@/lib/i18n';

const SWITCH_SELECTOR = 'a[data-language-switch]';
/** Everything that can open a link: a press or Enter, the middle button and the context menu. */
const OPENING_EVENTS = ['click', 'auxclick', 'contextmenu'] as const;

/**
 * `target` with `state` (a query string or a fragment) when it is the page at `current` in another
 * language, and without any state otherwise.
 */
export function switchHref(target: string, current: string, state: string): string {
  const samePage = splitLocale(target).path === splitLocale(current).path;
  return samePage ? `${target}${state}` : target;
}

/** Starts adding `state()` to the language links of this page; returns the function that stops it. */
export function keepStateOnLanguageSwitch(state: () => string): () => void {
  const onOpen = (event: Event): void => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>(SWITCH_SELECTOR);
    if (link) link.href = switchHref(link.pathname, location.pathname, state());
  };
  // Capture: the router reads the address in its own click listener on `document`.
  for (const type of OPENING_EVENTS) document.addEventListener(type, onOpen, true);
  return () => {
    for (const type of OPENING_EVENTS) document.removeEventListener(type, onOpen, true);
  };
}
