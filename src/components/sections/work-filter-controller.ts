// Behaviour of the Work filter tabs (P1.WORK.02, tech.md §5.7). On every page that has the bar:
// show it, apply the filter from `?type=`, and on a press hide the other cards, write the filter
// into the URL (so the link can be shared) and announce the number of results. A video that plays is
// paused, so nothing keeps sounding from a card that is gone.
//
// The URL is updated with replaceState, not pushState: the router (ClientRouter) treats a history
// entry that differs only by its query string as another page and would fetch and swap /work again
// on Back, with the full page transition, and its popstate listener runs before any of ours in
// Chromium. Replacing the entry keeps the filter in the URL, so Back from a case study (or any page)
// returns to /work with the same filter, and the router's history state (index, scroll) is kept.

import { keepStateOnLanguageSwitch } from '@/components/layout/language-switch';
import { pauseVideoPlayers } from '@/components/media/video-player-controller';
import { documentLocale } from '@/lib/i18n';
import { onPage } from '@/lib/lifecycle';

import {
  WORK_FILTER_ACTIVE_ATTR,
  WORK_FILTER_ATTR,
  WORK_FILTER_READY_ATTR,
  WORK_FILTER_STATUS_ATTR,
  WORK_FILTER_VALUE_ATTR,
  WORK_ITEM_HIDDEN_ATTR,
  WORK_TYPES,
  WORK_VIDEO_COUNT_ATTR,
  filterSearch,
  filterUrl,
  matchesFilter,
  parseFilter,
  resultText,
  type WorkFilter,
} from './work-filter';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

let installed = false;

function report(error: unknown): void {
  if (typeof reportError === 'function') reportError(error);
  else console.error(error);
}

function isFilter(value: string | undefined): value is WorkFilter {
  return value === 'all' || (WORK_TYPES as readonly string[]).includes(value ?? '');
}

function setupPage(): (() => void) | undefined {
  const bar = document.querySelector<HTMLElement>(`[${WORK_FILTER_ATTR}]`);
  const buttons = bar
    ? Array.from(bar.querySelectorAll<HTMLButtonElement>(`[${WORK_FILTER_VALUE_ATTR}]`))
    : [];
  const controlled = (buttons[0]?.getAttribute('aria-controls') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id));
  const list = controlled[0];
  const videos = controlled[1];
  if (!bar || !list || buttons.length === 0) return undefined;

  const cards = Array.from(list.querySelectorAll<HTMLElement>(':scope > [data-work-types]'));
  const videoCount = Number(videos?.getAttribute(WORK_VIDEO_COUNT_ATTR) ?? 0);
  // The Videos section leaves and returns as one item.
  const items = videos ? [...cards, videos] : cards;
  const status = document.querySelector<HTMLElement>(`[${WORK_FILTER_STATUS_ATTR}]`);
  const available = buttons.map((button) => button.dataset.workFilterValue).filter(isFilter);

  let current: WorkFilter = 'all';
  let disposed = false;
  let pending = 0;
  let finishFlip: (() => void) | null = null;

  function toggle(filter: WorkFilter): void {
    for (const item of items) {
      const shown = matchesFilter(filter, item.dataset.workTypes);
      item.toggleAttribute(WORK_ITEM_HIDDEN_ATTR, !shown);
    }
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.workFilterValue === filter));
    }
    list?.setAttribute(WORK_FILTER_ACTIVE_ATTR, filter);
  }

  function announce(filter: WorkFilter): void {
    if (!status) return;
    const count = {
      projects: cards.filter((card) => matchesFilter(filter, card.dataset.workTypes)).length,
      videos: matchesFilter(filter, 'video') ? videoCount : 0,
    };
    status.textContent = resultText(filter, count, documentLocale());
  }

  function apply(filter: WorkFilter, animate: boolean): void {
    if (filter === current) return;
    current = filter;
    pauseVideoPlayers(document);
    announce(filter);

    if (!animate || window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      finishFlip?.();
      toggle(filter);
      return;
    }
    const ticket = ++pending;
    import('./work-filter-flip')
      .then((flip) => {
        if (disposed || ticket !== pending) return;
        finishFlip = flip.finishFlip;
        flip.flipCards(items, () => toggle(current));
      })
      // No animation is no loss: show the result at once.
      .catch((error: unknown) => {
        if (!disposed && ticket === pending) toggle(current);
        report(error);
      });
  }

  const onClick = (event: MouseEvent): void => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>(
      `[${WORK_FILTER_VALUE_ATTR}]`,
    );
    const filter = button?.dataset.workFilterValue;
    if (!isFilter(filter) || filter === current) return;
    const href = filterUrl(filter, location.href);
    history.replaceState(history.state as unknown, '', href);
    apply(filter, true);
  };

  // First paint of the page: the filter from the URL, at once and without an announcement (the
  // router already announces the page title).
  const initial = parseFilter(location.search, available);
  current = initial;
  toggle(initial);
  bar.setAttribute(WORK_FILTER_READY_ATTR, '');

  bar.addEventListener('click', onClick);
  const stopKeepingState = keepStateOnLanguageSwitch(() => filterSearch(current));

  return () => {
    disposed = true;
    finishFlip?.();
    bar.removeEventListener('click', onClick);
    stopKeepingState();
  };
}

/** Registers the page lifecycle once per visit; later calls do nothing. */
export function installWorkFilter(): void {
  if (installed) return;
  installed = true;
  onPage(setupPage);
}
