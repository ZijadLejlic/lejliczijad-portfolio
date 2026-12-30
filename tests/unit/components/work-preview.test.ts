import { afterEach, describe, expect, it, vi } from 'vitest';

import { followWorkPreview, projectAtScroll } from '@/components/sections/work-preview';

describe('project at the scroll position', () => {
  it('gives every project the same part of the way, in order', () => {
    for (const count of [1, 3, 5]) {
      const seen: number[] = [];
      for (let middle = 1000; middle >= -200; middle -= 5)
        seen.push(projectAtScroll(middle, 1000, count));
      expect([...new Set(seen)]).toEqual(Array.from({ length: count }, (_, i) => i));
      expect(seen).toEqual([...seen].sort((a, b) => a - b));
    }
    expect(projectAtScroll(500, 1000, 3)).toBe(1);
  });

  it('stays on the first and the last project outside the lines', () => {
    expect(projectAtScroll(4000, 1000, 3)).toBe(0);
    expect(projectAtScroll(-4000, 1000, 3)).toBe(2);
    expect(projectAtScroll(0, 0, 0)).toBe(0);
  });
});

describe('work preview input', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps focus ahead of hover, ignores touch hover and releases listeners', () => {
    class Card extends EventTarget {
      attributes = new Set<string>();
      toggleAttribute(name: string, enabled: boolean) {
        if (enabled) this.attributes.add(name);
        else this.attributes.delete(name);
      }
    }
    const first = new Card();
    const second = new Card();
    const list = { querySelectorAll: () => [first, second] };
    vi.stubGlobal('document', { querySelector: () => list });
    vi.stubGlobal('window', new EventTarget());
    const controller = new AbortController();
    followWorkPreview(controller.signal);
    const enter = (pointerType: string) =>
      Object.assign(new Event('pointerenter'), { pointerType });
    first.dispatchEvent(enter('touch'));
    expect(first.attributes.size).toBe(0);
    first.dispatchEvent(new Event('focus'));
    second.dispatchEvent(enter('mouse'));
    expect(first.attributes.has('data-detail')).toBe(true);
    expect(second.attributes.has('data-detail')).toBe(false);
    first.dispatchEvent(new Event('blur'));
    expect(second.attributes.has('data-detail')).toBe(true);
    second.dispatchEvent(new Event('pointerleave'));
    expect(second.attributes.has('data-detail')).toBe(false);
    second.dispatchEvent(enter('mouse'));
    controller.abort();
    expect(second.attributes.size).toBe(0);
    first.dispatchEvent(new Event('focus'));
    expect(first.attributes.has('data-detail')).toBe(false);
  });
});
