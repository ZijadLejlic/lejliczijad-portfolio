import { afterEach, describe, expect, it, vi } from 'vitest';

import { observeClientOrbit } from '@/components/sections/client-orbit-controller';

function fixture() {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const attributes = new Set<string>();
  const ring = {
    ownerDocument: doc,
    toggleAttribute: (name: string, value: boolean) =>
      value ? attributes.add(name) : attributes.delete(name),
    removeAttribute: (name: string) => attributes.delete(name),
  } as unknown as HTMLElement;
  const observer = { observe: vi.fn(), disconnect: vi.fn() };
  let notify: (isIntersecting: boolean) => void = () => {};
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe = observer.observe;
      disconnect = observer.disconnect;

      constructor(callback: IntersectionObserverCallback) {
        notify = (isIntersecting) =>
          callback(
            [{ isIntersecting } as IntersectionObserverEntry],
            observer as unknown as IntersectionObserver,
          );
      }
    },
  );
  return {
    doc,
    ring,
    attributes,
    observer,
    intersect: (value: boolean) => notify(value),
    visibility: (hidden: boolean) => {
      doc.hidden = hidden;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('client orbit automatic pause', () => {
  const paused = 'data-client-auto-paused';

  it('pauses outside the viewport, and resumes only when both visible and in the foreground', () => {
    const { ring, attributes, observer, intersect, visibility } = fixture();
    const cleanup = observeClientOrbit(ring);
    expect(observer.observe).toHaveBeenCalledWith(ring);
    expect(attributes.has(paused)).toBe(false);
    intersect(false);
    expect(attributes.has(paused)).toBe(true);
    visibility(true);
    intersect(true);
    expect(attributes.has(paused)).toBe(true);
    visibility(false);
    expect(attributes.has(paused)).toBe(false);
    intersect(false);
    visibility(true);
    visibility(false);
    expect(attributes.has(paused)).toBe(true);
    cleanup();
    expect(observer.disconnect).toHaveBeenCalledOnce();
    expect(attributes.has(paused)).toBe(false);
    intersect(false);
    visibility(true);
    expect(attributes.has(paused)).toBe(false);
  });

  it('still handles hidden tabs if IntersectionObserver is unavailable', () => {
    const { ring, attributes, visibility } = fixture();
    vi.stubGlobal('IntersectionObserver', undefined);
    const cleanup = observeClientOrbit(ring);
    visibility(true);
    expect(attributes.has(paused)).toBe(true);
    visibility(false);
    expect(attributes.has(paused)).toBe(false);
    cleanup();
  });
});
