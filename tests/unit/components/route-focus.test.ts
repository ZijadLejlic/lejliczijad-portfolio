import { describe, expect, it, vi } from 'vitest';

import {
  AFTER_SWAP_EVENT,
  PAGE_LOAD_EVENT,
  initRouteFocus,
  moveFocusToPage,
  pickFocusTarget,
  type FocusRoot,
  type FocusableElement,
} from '@/components/layout/route-focus';
import { MAIN_CONTENT_ID } from '@/components/layout/skip-link';

// P1.LAY.09: after a client-side swap focus goes to the new page's <h1>.
function fakeElement(attributes: Record<string, string> = {}) {
  const attrs = new Map(Object.entries(attributes));
  const focus = vi.fn<(options?: FocusOptions) => void>();
  const element: FocusableElement = {
    hasAttribute: (name) => attrs.has(name),
    setAttribute: (name, value) => void attrs.set(name, value),
    focus,
  };
  return { element, attrs, focus };
}

function fakeRoot(parts: {
  mainH1?: FocusableElement;
  anyH1?: FocusableElement;
  main?: FocusableElement;
  ids?: Record<string, FocusableElement>;
}): FocusRoot {
  return {
    querySelector: (selector) => {
      if (selector === `#${MAIN_CONTENT_ID} h1`) return parts.mainH1 ?? null;
      if (selector === 'h1') return parts.anyH1 ?? parts.mainH1 ?? null;
      return null;
    },
    getElementById: (id) =>
      id === MAIN_CONTENT_ID ? (parts.main ?? null) : (parts.ids?.[id] ?? null),
  };
}

describe('pickFocusTarget', () => {
  it('prefers the h1 inside <main>', () => {
    const inMain = fakeElement().element;
    const elsewhere = fakeElement().element;
    expect(pickFocusTarget(fakeRoot({ mainH1: inMain, anyH1: elsewhere }))).toBe(inMain);
  });

  it('falls back to any h1, then to <main>', () => {
    const anyH1 = fakeElement().element;
    const main = fakeElement().element;
    expect(pickFocusTarget(fakeRoot({ anyH1, main }))).toBe(anyH1);
    expect(pickFocusTarget(fakeRoot({ main }))).toBe(main);
    expect(pickFocusTarget(fakeRoot({}))).toBeNull();
  });
});

describe('moveFocusToPage', () => {
  it('makes the heading focusable by script and focuses it without scrolling', () => {
    const h1 = fakeElement();
    expect(moveFocusToPage(fakeRoot({ mainH1: h1.element }), '')).toBe(true);
    expect(h1.attrs.get('tabindex')).toBe('-1');
    expect(h1.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('keeps a tabindex the element already has', () => {
    const main = fakeElement({ tabindex: '-1' });
    expect(moveFocusToPage(fakeRoot({ main: main.element }), '')).toBe(true);
    expect(main.attrs.get('tabindex')).toBe('-1');
    expect(main.focus).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the page has no h1 and no <main>', () => {
    expect(moveFocusToPage(fakeRoot({}), '')).toBe(false);
  });

  it('leaves focus to the anchor jump when the hash points at an element', () => {
    const h1 = fakeElement();
    const target = fakeElement();
    const root = fakeRoot({ mainH1: h1.element, ids: { pricing: target.element } });
    expect(moveFocusToPage(root, '#pricing')).toBe(false);
    expect(h1.focus).not.toHaveBeenCalled();
  });

  it('still focuses the heading when the hash matches nothing, or is malformed', () => {
    const h1 = fakeElement();
    const root = fakeRoot({ mainH1: h1.element });
    expect(moveFocusToPage(root, '#missing')).toBe(true);
    expect(moveFocusToPage(root, '#%E0%A4%A')).toBe(true);
    expect(h1.focus).toHaveBeenCalledTimes(2);
  });
});

describe('initRouteFocus', () => {
  function setup() {
    const target = new EventTarget();
    const h1 = fakeElement();
    const root = fakeRoot({ mainH1: h1.element });
    const dispose = initRouteFocus(target, root, () => '');
    const swap = () => target.dispatchEvent(new Event(AFTER_SWAP_EVENT));
    const load = () => target.dispatchEvent(new Event(PAGE_LOAD_EVENT));
    return { target, h1, dispose, swap, load };
  }

  it('does not move focus on the first full page load', () => {
    const { h1, load } = setup();
    load();
    expect(h1.focus).not.toHaveBeenCalled();
  });

  it('moves focus once per navigation, after the swap and its page load', () => {
    const { h1, swap, load } = setup();
    swap();
    expect(h1.focus).not.toHaveBeenCalled();
    load();
    expect(h1.focus).toHaveBeenCalledTimes(1);
    load();
    expect(h1.focus).toHaveBeenCalledTimes(1);
    swap();
    load();
    expect(h1.focus).toHaveBeenCalledTimes(2);
  });

  it('stops listening after dispose', () => {
    const { h1, dispose, swap, load } = setup();
    dispose();
    swap();
    load();
    expect(h1.focus).not.toHaveBeenCalled();
  });
});
