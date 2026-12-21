// Opens the FAQ question a link points at (P2.PAGES.02). The id sits on the <details> itself, and
// browsers scroll to it but do not open it, so a shared link like /faq#payment-methods would land
// on a closed question. Runs on load and when only the hash changes; it never closes anything.

import { onPage } from '@/lib/lifecycle';

export const FAQ_ROOT_ATTR = 'data-faq';

let installed = false;

function openFromHash(root: Element): void {
  const id = decodeURIComponentSafe(window.location.hash.replace(/^#/, ''));
  if (id === '') return;
  const target = root.querySelector<HTMLDetailsElement>(`details[id="${CSS.escape(id)}"]`);
  if (target) target.open = true;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
}

function setupPage(): (() => void) | undefined {
  const root = document.querySelector(`[${FAQ_ROOT_ATTR}]`);
  if (!root) return undefined;
  const handle = (): void => openFromHash(root);
  handle();
  window.addEventListener('hashchange', handle);
  return () => window.removeEventListener('hashchange', handle);
}

export function installFaqHash(): void {
  if (installed) return;
  installed = true;
  onPage(setupPage);
}
