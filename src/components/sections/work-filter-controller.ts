// Behaviour of the Work filter tabs (P1.WORK.02, tech.md §5.7). On every page that has the bar:
// show it, apply the filter from `?type=`, and on a press hide the other cards, write the filter
// into the URL (so the link can be shared) and announce the number of results.
//
// The URL is updated with replaceState, not pushState: the router (ClientRouter) treats a history
// entry that differs only by its query string as another page and would fetch and swap /work again
// on Back, with the full page transition, and its popstate listener runs before any of ours in
// Chromium. Replacing the entry keeps the filter in the URL, so Back from a case study (or any page)
// returns to /work with the same filter, and the router's history state (index, scroll) is kept.

import { onPage } from '@/lib/lifecycle';

import {
  WORK_FILTER_ACTIVE_ATTR,
  WORK_FILTER_ATTR,
  WORK_FILTER_STATUS_ATTR,
  WORK_FILTER_VALUE_ATTR,
  WORK_ITEM_HIDDEN_ATTR,
  WORK_TYPES,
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
  const listId = buttons[0]?.getAttribute('aria-controls');
  const list = listId ? document.getElementById(listId) : null;
  if (!bar || !list || buttons.length === 0) return undefined;

  const items = Array.from(list.querySelectorAll<HTMLElement>(':scope > [data-project-types]'));
  const status = document.querySelector<HTMLElement>(`[${WORK_FILTER_STATUS_ATTR}]`);
  const available = buttons.map((button) => button.dataset.workFilterValue).filter(isFilter);

  let current: WorkFilter = 'all';
  let disposed = false;
  let pending = 0;
  let finishFlip: (() => void) | null = null;

  function toggle(filter: WorkFilter): number {
    let count = 0;
    for (const item of items) {
      const shown = matchesFilter(filter, item.dataset.projectTypes);
      item.toggleAttribute(WORK_ITEM_HIDDEN_ATTR, !shown);
      if (shown) count += 1;
    }
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.workFilterValue === filter));
    }
    list?.setAttribute(WORK_FILTER_ACTIVE_ATTR, filter);
    return count;
  }

  function announce(filter: WorkFilter, count: number): void {
    if (status) status.textContent = resultText(filter, count);
  }

  function apply(filter: WorkFilter, animate: boolean): void {
    if (filter === current) return;
    current = filter;
    const count = items.filter((item) => matchesFilter(filter, item.dataset.projectTypes)).length;
    announce(filter, count);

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
  bar.hidden = false;

  bar.addEventListener('click', onClick);

  return () => {
    disposed = true;
    finishFlip?.();
    bar.removeEventListener('click', onClick);
  };
}

/** Registers the page lifecycle once per visit; later calls do nothing. */
export function installWorkFilter(): void {
  if (installed) return;
  installed = true;
  onPage(setupPage);
}
