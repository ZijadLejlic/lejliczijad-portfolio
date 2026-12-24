import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createFlightStage, SCROLL_REST_MS, stageChange } from '@/fx/flight/stage';

const VIEWPORT = 800;
const EXTRA = 720;

/** The few parts of the page the stage touches. */
function fakePage(initialTop: number) {
  const state = { top: initialTop, value: '', reduced: false };
  const element = {
    getAttribute: () => state.value,
    setAttribute: (_name: string, value: string) => {
      state.value = value;
    },
    getBoundingClientRect: () => {
      const height = 100 + (state.value === 'on' ? EXTRA : 0);
      return { top: state.top, bottom: state.top + height, height };
    },
  };
  const page = new EventTarget();
  const query = new EventTarget();
  const view = Object.assign(new EventTarget(), {
    innerHeight: VIEWPORT,
    matchMedia: () =>
      Object.defineProperty(query, 'matches', { configurable: true, get: () => state.reduced }),
    setTimeout: (callback: () => void, ms: number) => setTimeout(callback, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    scrollBy: vi.fn(({ top }: { top: number }) => {
      state.top -= top;
    }),
  });
  const style = { overflowAnchor: '', removeProperty: vi.fn() };
  vi.stubGlobal('window', view);
  vi.stubGlobal(
    'document',
    Object.assign(page, { documentElement: { style }, querySelector: () => element }),
  );
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => callback());
  const scrollTo = (top: number) => {
    state.top = top;
    view.dispatchEvent(new Event('scroll'));
  };
  return { state, element, page, query, view, scrollTo };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('flight stage', () => {
  it('changes its height only where nobody sees it', () => {
    expect(stageChange({ top: 800, bottom: 900 }, 800, true)).toBe('now');
    expect(stageChange({ top: 900, bottom: 1800 }, 800, false)).toBe('now');
    expect(stageChange({ top: 799, bottom: 900 }, 800, true)).toBe('later');
    expect(stageChange({ top: -900, bottom: 1 }, 800, false)).toBe('later');
    expect(stageChange({ top: -900, bottom: 0 }, 800, false)).toBe('compensated');
    expect(stageChange({ top: -900, bottom: -100 }, 800, true)).toBe('later');
  });

  it('comes with the live FX below the first screen, and not with reduced motion', () => {
    const { state, query } = fakePage(900);
    const stage = createFlightStage();
    expect(stage.box()).toBeNull();
    stage.setLive(true);
    expect(state.value).toBe('on');
    expect(stage.box()).toMatchObject({ top: 900, bottom: 900 + 100 + EXTRA });
    state.reduced = true;
    query.dispatchEvent(new Event('change'));
    expect(state.value).toBe('');
  });

  it('waits for the top of the page when the FX starts further down', () => {
    const { state, scrollTo } = fakePage(-300);
    createFlightStage().setLive(true);
    expect(state.value).toBe('');
    scrollTo(400);
    expect(state.value).toBe('');
    scrollTo(850);
    expect(state.value).toBe('on');
  });

  it('leaves without moving the page once the visitor is past it and the scroll rests', () => {
    const { state, view, scrollTo } = fakePage(900);
    const stage = createFlightStage();
    stage.setLive(true);
    scrollTo(-200);
    stage.dispose();
    expect(state.value).toBe('on');
    scrollTo(-1000);
    expect(state.value).toBe('on');
    vi.advanceTimersByTime(SCROLL_REST_MS);
    expect(state.value).toBe('');
    expect(view.scrollBy).toHaveBeenCalledWith({ top: -EXTRA, behavior: 'instant' });
    // Everything is cleaned up: later scrolls do nothing.
    state.value = 'on';
    scrollTo(900);
    expect(state.value).toBe('on');
  });

  it('prepares the next page before the router restores its scroll position', () => {
    const { page } = fakePage(900);
    createFlightStage().setLive(true);
    const next = { setAttribute: vi.fn() };
    const swap = Object.assign(new Event('astro:before-swap'), {
      newDocument: { querySelector: () => next },
    });
    page.dispatchEvent(swap);
    expect(next.setAttribute).toHaveBeenCalledWith('data-flight', 'on');
  });
});
