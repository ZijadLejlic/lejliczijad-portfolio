// Click tracking (P1.ANL.03). One delegated listener per visit reads `data-track` from whatever
// was clicked, so buttons and links declare their event in markup and the listener also covers
// pages that arrive through view transitions. Events that are not clicks (a video starting, a form
// being accepted) call `track()` from the code that knows they happened.
import { readTrackAttributes, sendEvent, TRACK_ATTR } from './analytics';

let installed = false;

export function installClickTracking(doc: Document = document): void {
  if (installed) return;
  installed = true;
  doc.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const tracked = target.closest(`[${TRACK_ATTR}]`);
    if (!tracked) return;
    const declared = readTrackAttributes(tracked);
    if (!declared) return;
    sendEvent(declared.event, declared.props);
  });
}
