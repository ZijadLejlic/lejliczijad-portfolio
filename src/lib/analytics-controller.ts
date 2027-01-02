// Click and view tracking (P1.ANL.03, P5.UP.21). One delegated listener per visit reads `data-track`
// from whatever was clicked, so buttons and links declare their event in markup and the listener also
// covers pages that arrive through view transitions. Case study links are recognised by their address.
// Other events that are not clicks (a video starting, a form being accepted) call `track()` from the
// code that knows they happened.
import { site } from '@/data/site';

import { readTrackAttributes, track, trackClick, TRACK_ATTR, TRACK_VIEW_ATTR } from './analytics';
import { onPage } from './lifecycle';

/** A view counts once the element is above the bottom quarter of the screen. */
const VIEW_ROOT_MARGIN = '0px 0px -25% 0px';

const clickInstalled = new WeakSet<Document>();
const viewInstalled = new WeakSet<Document>();

export function installClickTracking(doc: Document = document): void {
  if (clickInstalled.has(doc)) return;
  clickInstalled.add(doc);
  doc.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const tracked = target.closest(`[${TRACK_ATTR}]`);
    const declared = tracked && readTrackAttributes(tracked);
    const href = target.closest('a[href]')?.getAttribute('href') ?? null;
    trackClick(href, doc.URL, declared, site.social);
  });
}

export function installViewTracking(doc: Document = document): void {
  if (viewInstalled.has(doc)) return;
  viewInstalled.add(doc);
  onPage(
    () => {
      if (typeof IntersectionObserver === 'undefined') return undefined;
      const seen = new Set<'home' | 'case-study'>();
      const observer = new IntersectionObserver(
        (entries) => {
          for (const { isIntersecting, target } of entries) {
            if (!isIntersecting) continue;
            observer.unobserve(target);
            const page = target.getAttribute(TRACK_VIEW_ATTR);
            if ((page !== 'home' && page !== 'case-study') || seen.has(page)) continue;
            seen.add(page);
            track('testimonial_view', { page });
          }
        },
        { rootMargin: VIEW_ROOT_MARGIN },
      );
      for (const element of doc.querySelectorAll(`[${TRACK_VIEW_ATTR}]`)) observer.observe(element);
      return () => observer.disconnect();
    },
    { target: doc },
  );
}
