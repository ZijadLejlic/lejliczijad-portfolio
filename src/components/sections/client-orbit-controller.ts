// The CSS checkbox and hover/focus pauses stay usable without this progressive enhancement.
// Offscreen and hidden-tab pauses share one attribute; neither changes the manual preference.
export function observeClientOrbit(ring: HTMLElement): () => void {
  const doc = ring.ownerDocument;
  let inView = true;
  let active = true;

  const sync = (): void => {
    if (active) ring.toggleAttribute('data-client-auto-paused', !inView || doc.hidden);
  };

  const observer =
    typeof IntersectionObserver === 'undefined'
      ? undefined
      : new IntersectionObserver(([entry]) => {
          if (!entry) return;
          inView = entry.isIntersecting;
          sync();
        });

  observer?.observe(ring);
  doc.addEventListener('visibilitychange', sync);
  sync();

  return () => {
    active = false;
    observer?.disconnect();
    doc.removeEventListener('visibilitychange', sync);
    ring.removeAttribute('data-client-auto-paused');
  };
}
