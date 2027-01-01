// Click and view tracking (P1.ANL.03, P5.UP.21). One delegated listener per visit reads `data-track`
// from whatever was clicked, so buttons and links declare their event in markup and the listener also
// covers pages that arrive through view transitions. Case study links are recognised by their address.
// Other events that are not clicks (a video starting, a form being accepted) call `track()` from the
// code that knows they happened.
import {
  projectSlugFromLink,
  readTrackAttributes,
  sendEvent,
  track,
  TRACK_ATTR,
  TRACK_VIEW_ATTR,
} from './analytics';

/** A view counts once the element is above the bottom quarter of the screen. */
const VIEW_ROOT_MARGIN = '0px 0px -25% 0px';

let installed = false;

export function installClickTracking(doc: Document = document): void {
  if (installed) return;
  installed = true;
  doc.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const link = target.closest('a[href]');
    const slug = link && projectSlugFromLink(link.getAttribute('href') ?? '', doc.URL);
    if (slug) track('project_open', { slug });

    const tracked = target.closest(`[${TRACK_ATTR}]`);
    if (!tracked) return;
    const declared = readTrackAttributes(tracked);
    if (!declared) return;
    sendEvent(declared.event, declared.props);
  });
}

const watched = new WeakSet<Element>();
let observer: IntersectionObserver | undefined;

function watchViews(doc: Document): void {
  observer?.disconnect();
  observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting || watched.has(target)) continue;
        watched.add(target);
        observer?.unobserve(target);
        const page = target.getAttribute(TRACK_VIEW_ATTR);
        if (page === 'home' || page === 'case-study') track('testimonial_view', { page });
      }
    },
    { rootMargin: VIEW_ROOT_MARGIN },
  );
  for (const element of doc.querySelectorAll(`[${TRACK_VIEW_ATTR}]`)) {
    if (!watched.has(element)) observer.observe(element);
  }
}

export function installViewTracking(doc: Document = document): void {
  // `astro:page-load` fires on the first load and after every view transition.
  doc.addEventListener('astro:page-load', () => watchViews(doc));
}
