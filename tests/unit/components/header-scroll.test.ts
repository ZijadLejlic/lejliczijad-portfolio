import { describe, expect, it } from 'vitest';

import {
  clampScroll,
  HEADER_HIDE_AFTER,
  HEADER_HIDE_DELTA,
  HEADER_SHOW_DELTA,
  HEADER_TOP_OFFSET,
  initialHeaderState,
  nextHeaderState,
  revealHeader,
  type HeaderScrollState,
} from '@/components/layout/header';

// Header scroll rules (P1.LAY.04): transparent at the top, hidden on scroll down, shown on scroll up.
const MAX = 5000;

/** Plays a list of scroll positions through the rules, starting from the top of the page. */
function run(positions: number[], from: HeaderScrollState = initialHeaderState(0, MAX)) {
  return positions.reduce((state, y) => nextHeaderState(state, y, MAX), from);
}

describe('initialHeaderState', () => {
  it('is "top" for a page that loads at the top', () => {
    expect(initialHeaderState(0, MAX).mode).toBe('top');
    expect(initialHeaderState(HEADER_TOP_OFFSET, MAX).mode).toBe('top');
  });

  it('is "shown" for a page restored part-way down', () => {
    expect(initialHeaderState(1200, MAX)).toEqual({ mode: 'shown', anchor: 1200 });
  });

  it('treats an overscrolled position as the top', () => {
    expect(initialHeaderState(-40, MAX).mode).toBe('top');
  });
});

describe('clampScroll', () => {
  it.each([
    [-30, 5000, 0],
    [0, 5000, 0],
    [1234, 5000, 1234],
    [5030, 5000, 5000],
    [10, -5, 0],
  ])('clamps %d (max %d) to %d', (y, max, expected) => {
    expect(clampScroll(y, max)).toBe(expected);
  });
});

describe('nextHeaderState', () => {
  it('stays "top" while within the top offset', () => {
    expect(run([2, 6, HEADER_TOP_OFFSET]).mode).toBe('top');
  });

  it('shows (not hides) the header when it first leaves the top', () => {
    expect(run([HEADER_TOP_OFFSET + 1]).mode).toBe('shown');
    expect(run([HEADER_TOP_OFFSET + 1, 50]).mode).toBe('shown');
  });

  it('hides after scrolling down past the header by the hide distance', () => {
    const state = run([200, 200 + HEADER_HIDE_DELTA]);
    expect(state.mode).toBe('hidden');
  });

  it('does not hide before the page has scrolled past the header', () => {
    expect(run([20, 20 + HEADER_HIDE_DELTA * 2]).mode).toBe('shown');
    const edge = run([HEADER_HIDE_AFTER - 30, HEADER_HIDE_AFTER - 1]);
    expect(edge.mode).toBe('shown');
  });

  it('ignores small downward jitter', () => {
    expect(run([300, 300 + HEADER_HIDE_DELTA - 1]).mode).toBe('shown');
  });

  it('shows again after scrolling up by the show distance', () => {
    const hidden = run([300, 400, 500]);
    expect(hidden.mode).toBe('hidden');
    expect(run([500 - HEADER_SHOW_DELTA + 1], hidden).mode).toBe('hidden');
    expect(run([500 - HEADER_SHOW_DELTA], hidden).mode).toBe('shown');
  });

  it('measures the way back from the furthest point reached while hidden', () => {
    // Down to 600 (hidden), a small step up that is not enough, then further down: the turn point moves.
    const state = run([300, 400, 600, 600 - HEADER_SHOW_DELTA + 1, 700]);
    expect(state).toEqual({ mode: 'hidden', anchor: 700 });
    expect(run([700 - HEADER_SHOW_DELTA], state).mode).toBe('shown');
  });

  it('measures the way down from the lowest point reached while shown', () => {
    // Scrolling up while shown pulls the turn point up with it.
    const state = run([800, 790, 700, 650]);
    expect(state).toEqual({ mode: 'shown', anchor: 650 });
    expect(run([650 + HEADER_HIDE_DELTA - 1], state).mode).toBe('shown');
    expect(run([650 + HEADER_HIDE_DELTA], state).mode).toBe('hidden');
  });

  it('returns to "top" when scrolling back up to the start', () => {
    expect(run([400, 600, 300, 4]).mode).toBe('top');
  });

  describe('iOS rubber-banding', () => {
    it('does not hide at the top when pulled below zero and released', () => {
      expect(run([-10, -60, -20, 0, 3]).mode).toBe('top');
    });

    it('does not show the header when the bounce at the bottom returns', () => {
      const atBottom = run([4000, 4600, MAX]);
      expect(atBottom.mode).toBe('hidden');
      // The page is dragged past the end and springs back; the clamped position never moves.
      const bounced = run([MAX + 20, MAX + 55, MAX + 20, MAX + 4, MAX], atBottom);
      expect(bounced.mode).toBe('hidden');
    });

    it('does not flicker when the overscroll at the top overshoots on release', () => {
      // After a fling up the page rebounds to a few px below zero and settles at the top.
      const state = run([900, 500, 100, 5, -25, -8, 0]);
      expect(state.mode).toBe('top');
    });
  });
});

describe('revealHeader', () => {
  it('shows a hidden header and restarts the anchor from where the visitor is', () => {
    expect(revealHeader({ mode: 'hidden', anchor: 900 }, 900, MAX)).toEqual({
      mode: 'shown',
      anchor: 900,
    });
  });

  it('leaves a visible header alone', () => {
    const shown: HeaderScrollState = { mode: 'shown', anchor: 500 };
    expect(revealHeader(shown, 700, MAX)).toBe(shown);
    const top: HeaderScrollState = { mode: 'top', anchor: 0 };
    expect(revealHeader(top, 0, MAX)).toBe(top);
  });
});
