import { describe, expect, it, vi } from 'vitest';

import { TRANSITION_TWEENS, createStateController, type FxState } from '@/fx/core/state';
import {
  CONTENT_IN_MS,
  CONTENT_OUT_MS,
  DEFAULT_PAGE_STATE,
  OUT_WAIT_MAX_MS,
  attachPageTransitions,
  readPageState,
  withOutWait,
  type PageTransitionDeps,
  type TransitionPhase,
} from '@/fx/transitions/controller';

// The page transition has no WebGL and no DOM of its own: these tests fire Astro's navigation
// events on a plain EventTarget and drive the real state controller with update(delta), like the
// render loop does (P1.FX.14).

const FRAME = 1 / 60;

function preparation(loader: () => Promise<void> = () => Promise.resolve()) {
  const event = new Event('astro:before-preparation', { cancelable: true }) as Event & {
    loader: () => Promise<void>;
  };
  event.loader = loader;
  return event;
}

function swap(skip = vi.fn()) {
  const event = new Event('astro:before-swap') as Event & {
    viewTransition: { ready: Promise<unknown>; skipTransition: () => void };
  };
  event.viewTransition = { ready: Promise.resolve(), skipTransition: skip };
  return { event, skip };
}

function setup(overrides: Partial<PageTransitionDeps> = {}) {
  const target = new EventTarget();
  const state = createStateController();
  const phases: (TransitionPhase | null)[] = [];
  const content = { leave: vi.fn(), enter: vi.fn(), cancel: vi.fn() };
  let page: FxState = 'idle';
  const deps: PageTransitionDeps = {
    target,
    setState: (next, options) => state.setState(next, options),
    enabled: () => true,
    pageState: () => page,
    content,
    setPhase: (phase) => phases.push(phase),
    wait: () => new Promise(() => undefined),
    ...overrides,
  };
  const transitions = attachPageTransitions(deps);
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += FRAME) state.update(FRAME);
  };
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    target,
    state,
    phases,
    content,
    transitions,
    run,
    flush,
    setPage: (next: FxState) => (page = next),
  };
}

describe('timing budget', () => {
  it('keeps out + in within 700 ms and the content in step with the vortex', () => {
    expect(CONTENT_OUT_MS + CONTENT_IN_MS).toBeLessThanOrEqual(700);
    expect(CONTENT_OUT_MS).toBe(TRANSITION_TWEENS['transition-out'].duration * 1000);
    expect(CONTENT_IN_MS).toBe(TRANSITION_TWEENS['transition-in'].duration * 1000);
    expect(CONTENT_OUT_MS).toBeLessThanOrEqual(OUT_WAIT_MAX_MS);
    expect(OUT_WAIT_MAX_MS).toBe(350);
  });
});

describe('readPageState', () => {
  const main = (value: string | null) => ({ getAttribute: () => value }) as unknown as Element;

  it('reads a known state from data-fx-state', () => {
    expect(readPageState(main('hero'))).toBe('hero');
    expect(readPageState(main('section:selected-work'))).toBe('section:selected-work');
  });

  it('falls back to the default for missing, unknown or malformed values', () => {
    expect(readPageState(null)).toBe(DEFAULT_PAGE_STATE);
    expect(readPageState(main(null))).toBe(DEFAULT_PAGE_STATE);
    expect(readPageState(main('boom'))).toBe(DEFAULT_PAGE_STATE);
    expect(readPageState(main('section:Bad Id'))).toBe(DEFAULT_PAGE_STATE);
  });
});

describe('withOutWait', () => {
  it('waits for both the page and the out animation', async () => {
    let loaded = false;
    let outDone!: () => void;
    const out = new Promise<void>((resolve) => (outDone = resolve));
    const loader = withOutWait(
      () => Promise.resolve().then(() => void (loaded = true)),
      out,
      () => new Promise(() => undefined),
    );
    let finished = false;
    const done = loader().then(() => (finished = true));
    await Promise.resolve();
    await Promise.resolve();
    expect(loaded).toBe(true);
    expect(finished).toBe(false);
    outDone();
    await done;
    expect(finished).toBe(true);
  });

  it('never waits on the animation longer than OUT_WAIT_MAX_MS', async () => {
    const wait = vi.fn(() => Promise.resolve());
    const loader = withOutWait(() => Promise.resolve(), new Promise(() => undefined), wait);
    await loader();
    expect(wait).toHaveBeenCalledWith(OUT_WAIT_MAX_MS);
  });

  it('passes a loader failure on', async () => {
    const loader = withOutWait(
      () => Promise.reject(new Error('offline')),
      Promise.resolve(),
      () => Promise.resolve(),
    );
    await expect(loader()).rejects.toThrow('offline');
  });
});

describe('attachPageTransitions', () => {
  it('applies the first page state at once', () => {
    const target = new EventTarget();
    const state = createStateController();
    attachPageTransitions({
      target,
      setState: (next, options) => state.setState(next, options),
      enabled: () => true,
      pageState: () => 'hero',
      content: { leave: vi.fn(), enter: vi.fn(), cancel: vi.fn() },
      setPhase: vi.fn(),
      wait: () => Promise.resolve(),
    });
    expect(state.state).toBe('hero');
    expect(state.animating).toBe(false);
  });

  it('runs out, swap and in, then settles into the new page state', async () => {
    const t = setup();
    const prep = preparation();
    t.target.dispatchEvent(prep);
    expect(t.transitions.active).toBe(true);
    expect(t.state.state).toBe('transition-out');
    expect(t.content.leave).toHaveBeenCalledTimes(1);
    expect(t.phases).toEqual(['out']);

    const loaded = prep.loader();
    t.run(TRANSITION_TWEENS['transition-out'].duration + FRAME);
    await loaded;

    const { event, skip } = swap();
    t.target.dispatchEvent(event);
    expect(skip).toHaveBeenCalledTimes(1);

    t.setPage('section:contact');
    t.target.dispatchEvent(new Event('astro:after-swap'));
    expect(t.transitions.active).toBe(false);
    expect(t.state.state).toBe('transition-in');
    expect(t.content.enter).toHaveBeenCalledTimes(1);
    expect(t.phases).toEqual(['out', 'in']);

    t.run(TRANSITION_TWEENS['transition-in'].duration + FRAME);
    await t.flush();
    expect(t.phases).toEqual(['out', 'in', null]);
    expect(t.state.state).toBe('section:contact');
  });

  it('lets the navigation go once the out tween ends, without waiting on the cap', async () => {
    const t = setup();
    const prep = preparation();
    t.target.dispatchEvent(prep);
    let finished = false;
    const loaded = prep.loader().then(() => (finished = true));
    await t.flush();
    expect(finished).toBe(false);
    t.run(TRANSITION_TWEENS['transition-out'].duration + FRAME);
    await loaded;
    expect(finished).toBe(true);
  });

  it('does nothing when disabled (low tier, reduced motion): Astro keeps its own transition', () => {
    const t = setup({ enabled: () => false });
    const prep = preparation();
    const original = prep.loader;
    t.target.dispatchEvent(prep);
    expect(prep.loader).toBe(original);
    const { event, skip } = swap();
    t.target.dispatchEvent(event);
    t.target.dispatchEvent(new Event('astro:after-swap'));
    expect(skip).not.toHaveBeenCalled();
    expect(t.content.leave).not.toHaveBeenCalled();
    expect(t.content.enter).not.toHaveBeenCalled();
    expect(t.state.state).toBe('idle');
    expect(t.phases).toEqual([]);
  });

  it('continues a second navigation that starts mid-way out', () => {
    const t = setup();
    t.target.dispatchEvent(preparation());
    t.run(0.1);
    t.target.dispatchEvent(preparation());
    expect(t.content.leave).toHaveBeenCalledTimes(2);
    expect(t.state.state).toBe('transition-out');
    expect(t.state.animating).toBe(true);
  });

  it('leaves the page state to whoever interrupts the in tween', async () => {
    const t = setup();
    t.target.dispatchEvent(preparation());
    t.target.dispatchEvent(new Event('astro:after-swap'));
    t.run(0.1);
    void t.state.setState('hero');
    await t.flush();
    t.run(1);
    await t.flush();
    expect(t.state.state).toBe('hero');
  });

  it('ignores a stale in tween when a new navigation starts', async () => {
    const t = setup();
    t.target.dispatchEvent(preparation());
    t.target.dispatchEvent(new Event('astro:after-swap'));
    t.run(0.1);
    t.target.dispatchEvent(preparation());
    await t.flush();
    expect(t.state.state).toBe('transition-out');
    expect(t.phases.at(-1)).toBe('out');
  });

  it('restores the current page if the loader fails instead of swapping', async () => {
    const t = setup();
    const prep = preparation(() => Promise.reject(new Error('offline')));
    t.target.dispatchEvent(prep);
    await expect(prep.loader()).rejects.toThrow('offline');
    expect(t.transitions.active).toBe(false);
    expect(t.content.cancel).toHaveBeenCalledOnce();
    expect(t.phases.at(-1)).toBeNull();
    expect(t.state.state).toBe('idle');
  });

  it('releases the page if another listener cancels preparation before the loader', async () => {
    const t = setup();
    t.target.addEventListener('astro:before-preparation', (event) => event.preventDefault());
    t.target.dispatchEvent(preparation());
    await t.flush();
    expect(t.transitions.active).toBe(false);
    expect(t.content.cancel).toHaveBeenCalledOnce();
    expect(t.state.state).toBe('idle');
  });

  it('observes only the current abort signal, including before the swap', async () => {
    const t = setup();
    const old = new AbortController();
    const current = new AbortController();
    t.target.dispatchEvent(Object.assign(preparation(), { signal: old.signal }));
    t.target.dispatchEvent(Object.assign(preparation(), { signal: current.signal }));
    old.abort();
    await t.flush();
    expect(t.content.cancel).not.toHaveBeenCalled();
    current.abort();
    await t.flush();
    expect(t.content.cancel).toHaveBeenCalledOnce();
    expect(t.transitions.active).toBe(false);
    expect(t.state.state).toBe('idle');
  });

  it('keeps the exit going when a second click aborts the first, as the router does', async () => {
    const t = setup();
    const first = new AbortController();
    t.target.dispatchEvent(Object.assign(preparation(), { signal: first.signal }));
    t.run(0.1);
    // Astro aborts the old navigation right before it announces the new one.
    first.abort();
    t.target.dispatchEvent(preparation());
    await t.flush();
    expect(t.content.cancel).not.toHaveBeenCalled();
    expect(t.phases).toEqual(['out', 'out']);
    expect(t.transitions.active).toBe(true);
    expect(t.state.state).toBe('transition-out');
  });

  it('does not let an old failed loader cancel the new navigation', async () => {
    const t = setup();
    const first = preparation(() => Promise.reject(new Error('offline')));
    t.target.dispatchEvent(first);
    const failed = first.loader();
    t.target.dispatchEvent(preparation());
    await expect(failed).rejects.toThrow('offline');
    expect(t.transitions.active).toBe(true);
    expect(t.content.cancel).not.toHaveBeenCalled();
  });

  it('releases the outgoing fill if FX stops before the swap', () => {
    const t = setup();
    t.target.dispatchEvent(preparation());
    t.transitions.dispose();
    t.transitions.dispose();
    expect(t.content.cancel).toHaveBeenCalledTimes(1);
    expect(t.phases.at(-1)).toBeNull();
  });

  it('clears an interrupted exit when the next navigation disables motion', () => {
    let enabled = true;
    const t = setup({ enabled: () => enabled });
    t.target.dispatchEvent(preparation());
    enabled = false;
    t.target.dispatchEvent(preparation());
    expect(t.content.cancel).toHaveBeenCalledTimes(1);
    expect(t.phases.at(-1)).toBeNull();
  });

  it('ignores a late entrance completion after motion is disabled', async () => {
    let enabled = true;
    const t = setup({ enabled: () => enabled });
    t.target.dispatchEvent(preparation());
    t.target.dispatchEvent(new Event('astro:after-swap'));
    enabled = false;
    t.target.dispatchEvent(preparation());
    expect(t.phases.at(-1)).toBeNull();
    t.run(1);
    await t.flush();
    expect(t.content.cancel).toHaveBeenCalledTimes(1);
    expect(t.phases).toEqual(['out', 'in', null]);
  });

  it('removes its listeners on dispose', () => {
    const t = setup();
    t.transitions.dispose();
    expect(t.phases).toEqual([null]);
    t.target.dispatchEvent(preparation());
    expect(t.content.leave).not.toHaveBeenCalled();
    expect(t.state.state).toBe('idle');
  });
});
