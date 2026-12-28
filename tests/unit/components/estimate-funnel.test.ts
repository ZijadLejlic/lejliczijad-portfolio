import { afterEach, describe, expect, it, vi } from 'vitest';

import { createEstimateFunnel } from '@/components/sections/estimate-funnel';

const umamiTrack = vi.fn();

function funnel() {
  vi.stubGlobal('window', { umami: { track: umamiTrack } });
  return createEstimateFunnel();
}

const sent = () => umamiTrack.mock.calls.map(([event, props]) => [event, props]);

afterEach(() => {
  umamiTrack.mockClear();
  vi.unstubAllGlobals();
});

describe('estimate funnel (P2.EST.11)', () => {
  it('starts once, however many answers the visitor gives', () => {
    const events = funnel();
    events.started();
    events.started();
    expect(sent()).toEqual([['estimate_started', undefined]]);
  });

  it('counts a step once, and starts the funnel if Continue was the first action', () => {
    const events = funnel();
    events.reached('features');
    events.reached('features');
    events.reached('timeline');
    expect(sent()).toEqual([
      ['estimate_started', undefined],
      ['estimate_step', { step: 'features' }],
      ['estimate_step', { step: 'timeline' }],
    ]);
  });

  it('completes once', () => {
    const events = funnel();
    events.started();
    events.completed();
    events.completed();
    expect(sent()).toEqual([
      ['estimate_started', undefined],
      ['estimate_completed', undefined],
    ]);
  });

  it('does not count a shared result the visitor only looked at', () => {
    funnel().completed();
    expect(sent()).toEqual([]);
  });
});
