import { describe, expect, it, vi } from 'vitest';

import { BEFORE_SWAP_EVENT, PAGE_LOAD_EVENT, onPage } from '@/lib/lifecycle';

// P1.LAY.08: the router fires page-load after every navigation and before-swap before each swap.
function setup() {
  const target = new EventTarget();
  const onError = vi.fn();
  const load = () => target.dispatchEvent(new Event(PAGE_LOAD_EVENT));
  const swap = () => target.dispatchEvent(new Event(BEFORE_SWAP_EVENT));
  return { target, onError, load, swap };
}

describe('onPage', () => {
  it('runs init on every page load and cleanup before each swap', () => {
    const { target, onError, load, swap } = setup();
    const cleanup = vi.fn();
    const init = vi.fn(() => cleanup);
    onPage(init, { target, onError });

    load();
    expect(init).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();

    swap();
    expect(cleanup).toHaveBeenCalledTimes(1);
    load();
    swap();
    expect(init).toHaveBeenCalledTimes(2);
    expect(cleanup).toHaveBeenCalledTimes(2);
    expect(onError).not.toHaveBeenCalled();
  });

  it('runs each cleanup once, even if the swap event repeats', () => {
    const { target, load, swap } = setup();
    const cleanup = vi.fn();
    onPage(() => cleanup, { target });
    load();
    swap();
    swap();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('cleans up the previous page when a load arrives without a swap', () => {
    const { target, load } = setup();
    const cleanup = vi.fn();
    onPage(() => cleanup, { target });
    load();
    load();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('accepts an init that returns nothing', () => {
    const { target, onError, load, swap } = setup();
    onPage(() => undefined, { target, onError });
    load();
    swap();
    expect(onError).not.toHaveBeenCalled();
  });

  it('keeps listener counts flat over 50 navigations', () => {
    const { target, load, swap } = setup();
    const active = new Set<string>();
    let adds = 0;
    onPage(
      () => {
        const id = `listener-${adds}`;
        adds += 1;
        active.add(id);
        return () => active.delete(id);
      },
      { target },
    );

    load();
    for (let i = 0; i < 50; i += 1) {
      swap();
      load();
      expect(active.size).toBe(1);
    }
    expect(adds).toBe(51);
  });

  it('reports a throwing init and still cleans up and runs the next page', () => {
    const { target, onError, load, swap } = setup();
    const boom = new Error('init failed');
    let calls = 0;
    const cleanup = vi.fn();
    onPage(
      () => {
        calls += 1;
        if (calls === 1) throw boom;
        return cleanup;
      },
      { target, onError },
    );

    load();
    expect(onError).toHaveBeenCalledWith(boom);
    swap();
    load();
    swap();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('reports a throwing cleanup and keeps going', () => {
    const { target, onError, load, swap } = setup();
    const boom = new Error('cleanup failed');
    let calls = 0;
    const init = vi.fn(() => {
      calls += 1;
      return calls === 1
        ? () => {
            throw boom;
          }
        : undefined;
    });
    onPage(init, { target, onError });

    load();
    swap();
    expect(onError).toHaveBeenCalledWith(boom);
    load();
    expect(init).toHaveBeenCalledTimes(2);
  });

  it('does not let one handler failure stop another handler on the same event', () => {
    const { target, onError, load } = setup();
    const second = vi.fn();
    onPage(
      () => {
        throw new Error('first');
      },
      { target, onError },
    );
    onPage(second, { target, onError });
    load();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('dispose stops listening and runs the active cleanup', () => {
    const { target, load, swap } = setup();
    const cleanup = vi.fn();
    const init = vi.fn(() => cleanup);
    const dispose = onPage(init, { target });

    load();
    dispose();
    expect(cleanup).toHaveBeenCalledTimes(1);

    swap();
    load();
    expect(init).toHaveBeenCalledTimes(1);
  });
});
