// Behavior of the Cal.com facade (P1.CONT.02). One delegated click listener per document, so it also
// covers pages that arrive through a view transition. The click opens the dialog and creates the
// iframe; closing the dialog removes it again, so a closed calendar holds no Cal.com page.
import { closeModal, openModal } from '@/components/ui/modal-controller';
import { site } from '@/data/site';
import { track } from '@/lib/analytics';

import {
  CAL_EMBED,
  CAL_EMBED_ATTR,
  CAL_EMBED_FALLBACK_ATTR,
  CAL_EMBED_SLOT_ATTR,
  CAL_EMBED_TITLE_ATTR,
  calEmbedUrl,
} from './cal-embed';

const installed = new WeakSet<Document>();

function removeFrame(dialog: HTMLDialogElement): void {
  dialog.querySelector(`[${CAL_EMBED_SLOT_ATTR}] iframe`)?.remove();
}

/** Opens the calendar for `link`. Returns false (and does nothing) if the page cannot be embedded. */
export function openCalEmbed(link: HTMLElement): boolean {
  const doc = link.ownerDocument;
  const dialog = doc.getElementById(CAL_EMBED.modalId);
  const slot = dialog?.querySelector(`[${CAL_EMBED_SLOT_ATTR}]`);
  const booking = link.getAttribute(CAL_EMBED_ATTR) || (link.getAttribute('href') ?? '');
  const src = calEmbedUrl(booking);
  if (!(dialog instanceof HTMLDialogElement) || !slot || src === null) return false;

  removeFrame(dialog);
  const frame = doc.createElement('iframe');
  frame.className = 'cal-embed__frame';
  frame.src = src;
  frame.title = link.getAttribute(CAL_EMBED_TITLE_ATTR) ?? CAL_EMBED.title;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  slot.append(frame);

  const fallback = dialog.querySelector(`[${CAL_EMBED_FALLBACK_ATTR}]`);
  fallback?.setAttribute('href', booking);

  // `close` is queued, so the one from an earlier close can arrive after a quick reopen; it must
  // not remove the iframe of the dialog that is open again.
  dialog.addEventListener(
    'close',
    () => {
      if (!dialog.open) removeFrame(dialog);
    },
    { once: true },
  );
  // A button inside the mobile menu or "Meet me" closes that dialog first: no stacked modals, a
  // playing video stops, and focus later returns to what opened the first dialog.
  const host = link.closest('dialog');
  if (host && host !== dialog) {
    closeModal(host);
    openModal(dialog, doc.activeElement);
  } else {
    openModal(dialog, link);
  }
  return true;
}

function onClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const link = target.closest<HTMLElement>(`[${CAL_EMBED_ATTR}]`);
  if (!link) return;
  // ctrl/cmd/shift/alt clicks keep doing what a link does (open Cal.com in a tab).
  const modified = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
  const opened = !modified && openCalEmbed(link);
  if (opened) event.preventDefault();

  // A call type card links to Cal.com itself, so following it opens the calendar too.
  const href = link.getAttribute('href') ?? '';
  if (!opened && calEmbedUrl(href) === null) return;
  const booking = link.getAttribute(CAL_EMBED_ATTR) || href;
  track('cal_booking_opened', {
    call: booking === site.cal.consultation ? 'consultation' : 'intro',
  });
}

export function installCalEmbed(doc: Document): void {
  if (installed.has(doc)) return;
  installed.add(doc);
  // Capture: it has to cancel the navigation before <ClientRouter /> sees a /contact link.
  doc.addEventListener('click', onClick, { capture: true });
  // Swapping the page removes the dialog, but a half-open calendar must not outlive it.
  doc.addEventListener('astro:before-swap', () => {
    const dialog = doc.getElementById(CAL_EMBED.modalId);
    if (dialog instanceof HTMLDialogElement) removeFrame(dialog);
  });
}
