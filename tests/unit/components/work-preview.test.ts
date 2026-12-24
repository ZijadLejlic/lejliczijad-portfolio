import { describe, expect, it } from 'vitest';

import { projectAtScroll } from '@/components/sections/work-preview';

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
