// Behavior of the header on scroll (P1.LAY.04): transparent at the top, hidden while scrolling
// down, visible again on the first scroll up. The rules are in header.ts (`nextHeaderState`); this
// file reads the scroll position once per frame and writes `data-header-state` for the CSS.
//
// It also watches the page hero, if there is one (P1.LAY.12): while the hero is on screen the
// header's CTA and badge stay hidden, because the hero shows its own.
//
// The header is rendered again on every navigation, so everything starts and stops per page.
import { onPage } from '@/lib/lifecycle';

import {
  HEADER_ATTR,
  HEADER_HERO_ATTR,
  HEADER_HERO_PASSED_ATTR,
  HEADER_STATE_ATTR,
  heroRootMargin,
  initialHeaderState,
  nextHeaderState,
  revealHeader,
  type HeaderScrollState,
} from './header';

function maxScroll(): number {
  const root = document.documentElement;
  return Math.max(0, root.scrollHeight - root.clientHeight);
}

/** Shows the header's CTA and badge only while the page hero is off screen. */
function watchHero(header: HTMLElement): (() => void) | undefined {
  const hero = document.querySelector(`[${HEADER_HERO_ATTR}]`);
  if (!hero) return undefined;
  // Without IntersectionObserver the copies stay visible: a duplicate beats a missing CTA.
  if (typeof IntersectionObserver === 'undefined') {
    header.setAttribute(HEADER_HERO_PASSED_ATTR, '');
    return undefined;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const last = entries[entries.length - 1];
      if (!last) return;
      header.toggleAttribute(HEADER_HERO_PASSED_ATTR, !last.isIntersecting);
    },
    { rootMargin: heroRootMargin(header.offsetHeight) },
  );
  observer.observe(hero);
  return () => observer.disconnect();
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
  const stopHero = watchHero(header);

  return () => {
    stopHero?.();
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    header.removeEventListener('focusin', onFocusIn);
  };
}

onPage(start);
