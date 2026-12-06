// Behavior of the header on scroll (P1.LAY.04): transparent at the top, hidden while scrolling
// down, visible again on the first scroll up. The rules are in header.ts (`nextHeaderState`); this
// file reads the scroll position once per frame and writes `data-header-state` for the CSS.
//
// The header is rendered again on every navigation, so everything starts and stops per page.
import { onPage } from '@/lib/lifecycle';

import {
  HEADER_ATTR,
  HEADER_STATE_ATTR,
  initialHeaderState,
  nextHeaderState,
  revealHeader,
  type HeaderScrollState,
} from './header';

function maxScroll(): number {
  const root = document.documentElement;
  return Math.max(0, root.scrollHeight - root.clientHeight);
}

function start(): (() => void) | undefined {
  const header = document.querySelector<HTMLElement>(`[${HEADER_ATTR}]`);
  if (!header) return undefined;

  let state: HeaderScrollState = initialHeaderState(window.scrollY, maxScroll());
  let frame = 0;

  const apply = (): void => {
    header.setAttribute(HEADER_STATE_ATTR, state.mode);
  };

  const read = (): void => {
    frame = 0;
    state = nextHeaderState(state, window.scrollY, maxScroll());
    apply();
  };

  // One read per frame, however many scroll events fire.
  const schedule = (): void => {
    if (frame === 0) frame = requestAnimationFrame(read);
  };

  // A hidden header must not trap keyboard users off-screen: focus inside it brings it back.
  const onFocusIn = (): void => {
    state = revealHeader(state, window.scrollY, maxScroll());
    apply();
  };

  apply();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  header.addEventListener('focusin', onFocusIn);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    header.removeEventListener('focusin', onFocusIn);
  };
}

onPage(start);
