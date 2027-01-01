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
    const cover = Object.assign(new Card(), { loading: 'lazy', complete: false, naturalWidth: 0 });
    const detail = Object.assign(new Card(), { complete: true, naturalWidth: 640 });
    const jump = new EventTarget();
    const list = {
      id: 'selected-work',
      querySelectorAll: (selector: string) => {
        if (selector === 'a') return [first, second];
        return selector.endsWith('.current') ? [cover] : [cover, detail];
      },
    };
    vi.stubGlobal('document', {
      querySelector: (selector: string) => (selector === 'a[href="#selected-work"]' ? jump : list),
    });
    vi.stubGlobal('window', new EventTarget());
    const controller = new AbortController();
    followWorkPreview(controller.signal);
    expect(cover.attributes.has('data-ready')).toBe(false);
    expect(detail.attributes.has('data-ready')).toBe(true);
    jump.dispatchEvent(new Event('click'));
    expect(cover.loading).toBe('eager');
    Object.assign(cover, { complete: true, naturalWidth: 1200 });
    cover.dispatchEvent(new Event('load'));
    expect(cover.attributes.has('data-ready')).toBe(true);
    detail.naturalWidth = 0;
    detail.dispatchEvent(new Event('error'));
    expect(detail.attributes.has('data-ready')).toBe(false);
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
