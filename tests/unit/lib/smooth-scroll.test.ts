import { describe, expect, it } from 'vitest';

import {
  LENIS_OPTIONS,
  SMOOTH_SCROLL_QUERY,
  isInPageHashLink,
  keyInterruptsSmoothScroll,
} from '@/lib/smooth-scroll';

const key = (value: string, modifiers: { ctrlKey?: boolean; metaKey?: boolean } = {}) => ({
  key: value,
  ctrlKey: modifiers.ctrlKey ?? false,
  metaKey: modifiers.metaKey ?? false,
});

describe('SMOOTH_SCROLL_QUERY', () => {
  it('needs a fine pointer that can hover and no reduced motion', () => {
    expect(SMOOTH_SCROLL_QUERY).toContain('(hover: hover)');
    expect(SMOOTH_SCROLL_QUERY).toContain('(pointer: fine)');
    expect(SMOOTH_SCROLL_QUERY).toContain('(prefers-reduced-motion: no-preference)');
  });
});

describe('LENIS_OPTIONS', () => {
  it('smooths the wheel only and leaves touch and anchors native', () => {
    expect(LENIS_OPTIONS.smoothWheel).toBe(true);
    expect(LENIS_OPTIONS.syncTouch).toBe(false);
    expect(LENIS_OPTIONS.anchors).toBe(false);
    expect(LENIS_OPTIONS.lerp).toBe(0.1);
  });

  it('lets nested scroll boxes scroll and runs its frame loop only while gliding', () => {
    expect(LENIS_OPTIONS.allowNestedScroll).toBe(true);
    expect(LENIS_OPTIONS.autoRaf).toBe(true);
  });
});

describe('keyInterruptsSmoothScroll', () => {
  it.each([' ', 'PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp', 'Tab', 'Enter'])(
    'stops the glide for %j',
    (value) => {
      expect(keyInterruptsSmoothScroll(key(value))).toBe(true);
    },
  );

  it('stops the glide for find in page with Cmd or Ctrl', () => {
    expect(keyInterruptsSmoothScroll(key('f', { metaKey: true }))).toBe(true);
    expect(keyInterruptsSmoothScroll(key('F', { ctrlKey: true }))).toBe(true);
    expect(keyInterruptsSmoothScroll(key('g', { metaKey: true }))).toBe(true);
  });

  it('ignores typing and modifier keys', () => {
    for (const value of ['a', 'f', 'g', 'Shift', 'Meta', 'Control', 'Escape', 'ArrowLeft']) {
      expect(keyInterruptsSmoothScroll(key(value))).toBe(false);
    }
  });
});

describe('isInPageHashLink', () => {
  const page = 'https://lejliczijad.com/work?type=app';

  it('accepts a fragment on the same page, relative or absolute', () => {
    expect(isInPageHashLink('#results', page)).toBe(true);
    expect(isInPageHashLink('https://lejliczijad.com/work?type=app#results', page)).toBe(true);
    expect(isInPageHashLink('?type=app#results', page)).toBe(true);
  });

  it('rejects links that load another page or have no fragment', () => {
    expect(isInPageHashLink('/about#story', page)).toBe(false);
    expect(isInPageHashLink('/work#results', page)).toBe(false);
    expect(isInPageHashLink('https://example.com/work?type=app#results', page)).toBe(false);
    expect(isInPageHashLink('/work?type=app', page)).toBe(false);
  });

  it('rejects what cannot be parsed', () => {
    expect(isInPageHashLink('#a', 'not a url')).toBe(false);
    expect(isInPageHashLink('http://[bad', page)).toBe(false);
  });
});
