// Behavior of the Textarea counter (P1.DS.21): keeps the visible count in step with the text and
// speaks through the live region only when the level changes (see counterState in form.ts).
// One delegated listener per document, plus a sync on every page load, because the router swaps
// the DOM without reloading this module.
import { documentLocale } from '@/lib/i18n';
import { onPage } from '@/lib/lifecycle';

import { counterState } from './form';

const installed = new WeakSet<Document>();

const COUNTER_SELECTOR = '[data-counter]';

function counterFor(textarea: HTMLTextAreaElement): HTMLElement | null {
  return textarea.closest('.field')?.querySelector<HTMLElement>(COUNTER_SELECTOR) ?? null;
}

/**
 * Brings one counter in line with its textarea. `announce` is false for the first sync after a
 * page load, so a form restored with text in it does not start talking.
 */
export function syncCounter(textarea: HTMLTextAreaElement, announce: boolean): void {
  const counter = counterFor(textarea);
  if (!counter || textarea.maxLength <= 0) return;

  const state = counterState(textarea.value.length, textarea.maxLength, documentLocale());
  const previous = counter.dataset['level'];
  counter.hidden = false;
  counter.dataset['level'] = state.level;

  const text = counter.querySelector<HTMLElement>('[data-counter-text]');
  if (text) text.textContent = state.text;

  const status = counter.querySelector<HTMLElement>('[data-counter-status]');
  if (status && previous !== state.level) {
    status.textContent = announce ? state.announcement : '';
  }
}

function syncAll(doc: Document): void {
  for (const textarea of doc.querySelectorAll<HTMLTextAreaElement>('textarea[maxlength]')) {
    syncCounter(textarea, false);
  }
}

export function installTextareaCounters(doc: Document): void {
  if (installed.has(doc)) return;
  installed.add(doc);

  doc.addEventListener('input', (event) => {
    if (event.target instanceof HTMLTextAreaElement) syncCounter(event.target, true);
  });
  onPage(() => {
    syncAll(doc);
    return undefined;
  });
}
