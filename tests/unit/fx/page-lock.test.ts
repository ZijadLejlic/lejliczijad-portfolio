import { describe, expect, it, vi } from 'vitest';

import { FX_PAGE_LOCK_ATTRIBUTE } from '@/components/layout/fx-canvas';
import { attachPageLock } from '@/fx/core/page-lock';

// The lock itself, on a fake canvas. That the page keeps its height and the canvas its place on a
// real touch screen is covered by tests/e2e/fx-page-lock.spec.ts.
function setup(touch: boolean, scrollY = 0) {
  const attributes = new Map<string, string>();
  const canvas = {
    style: { transform: '' },
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
  };
  const listeners = new Set<() => void>();
  const view = {
    scrollY,
    addEventListener: vi.fn((_: string, listener: () => void) => void listeners.add(listener)),
    removeEventListener: vi.fn(
      (_: string, listener: () => void) => void listeners.delete(listener),
    ),
  };
  const lock = attachPageLock(canvas, touch, view as never);
  return { lock, canvas, view, listeners, attributes };
}

describe('attachPageLock', () => {
  it('leaves the canvas fixed without a touch screen', () => {
    const { lock, canvas, attributes, listeners } = setup(false, 300);
    lock.update();
    expect(canvas.style.transform).toBe('');
    expect(attributes.size).toBe(0);
    expect(listeners.size).toBe(0);
  });

  it('keeps the canvas over the screen, also on a page that opens scrolled', () => {
    const { lock, canvas, view, attributes } = setup(true, 300);
    expect(attributes.has(FX_PAGE_LOCK_ATTRIBUTE)).toBe(true);
    expect(canvas.style.transform).toBe('translate3d(0, 300px, 0)');
    view.scrollY = 120.5;
    lock.update();
    expect(canvas.style.transform).toBe('translate3d(0, 120.5px, 0)');
    // Rubber band at the top of the page: the canvas stays on the screen, not on the page.
    view.scrollY = -40;
    lock.update();
    expect(canvas.style.transform).toBe('translate3d(0, -40px, 0)');
  });

  it('follows the scroll while nobody draws', () => {
    const { canvas, view, listeners } = setup(true);
    view.scrollY = 900;
    for (const listener of listeners) listener();
    expect(canvas.style.transform).toBe('translate3d(0, 900px, 0)');
  });

  it('goes back to a fixed canvas on dispose', () => {
    const { lock, canvas, listeners, attributes } = setup(true, 300);
    lock.dispose();
    expect(canvas.style.transform).toBe('');
    expect(attributes.size).toBe(0);
    expect(listeners.size).toBe(0);
  });
});
