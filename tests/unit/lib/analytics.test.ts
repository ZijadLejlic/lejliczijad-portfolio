import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  isEventName,
  projectSlugFromLink,
  readTrackAttributes,
  sendEvent,
  track,
  trackAttributes,
  type EventName,
} from '@/lib/analytics';

const PRD_EVENTS: EventName[] = [
  'cta_book_call_click',
  'project_open',
  'testimonial_view',
  'cal_booking_opened',
  'contact_submit_success',
  'estimate_started',
  'estimate_step',
  'estimate_completed',
  'estimate_email_sent',
  'lead_magnet_submit',
  'resume_download',
  'video_play',
  'outbound_live_project',
  'meet_me_open',
];

// The unit project runs in Node, so `window` and elements are minimal stand-ins.
const win: { umami?: Window['umami'] } = {};
beforeEach(() => {
  vi.stubGlobal('window', win);
});
afterEach(() => {
  delete win.umami;
  vi.unstubAllGlobals();
});

function fakeElement(attributes: Record<string, string>) {
  return {
    getAttribute: (name: string) => attributes[name] ?? null,
    getAttributeNames: () => Object.keys(attributes),
  };
}

describe('events (P1.ANL.03)', () => {
  it('knows exactly the events from prd.md §6.10', () => {
    for (const name of PRD_EVENTS) expect(isEventName(name)).toBe(true);
    expect(isEventName('page_view')).toBe(false);
    expect(isEventName('')).toBe(false);
  });

  it('keeps every event name inside Umami limit of 50 characters', () => {
    for (const name of PRD_EVENTS) expect(name.length).toBeLessThanOrEqual(50);
  });
});

describe('track', () => {
  it('forwards the event and its properties to Umami', () => {
    const umamiTrack = vi.fn();
    win.umami = { track: umamiTrack };
    track('cta_book_call_click', { location: 'hero' });
    track('contact_submit_success');
    expect(umamiTrack).toHaveBeenNthCalledWith(1, 'cta_book_call_click', { location: 'hero' });
    expect(umamiTrack).toHaveBeenNthCalledWith(2, 'contact_submit_success', undefined);
  });

  it('does nothing without the tracker (previews, dev, Do Not Track)', () => {
    expect(() => track('meet_me_open')).not.toThrow();
  });

  it('never throws when the tracker does', () => {
    win.umami = {
      track: () => {
        throw new Error('blocked');
      },
    };
    expect(() => track('video_play', { id: 'aaaaaaaaaaa' })).not.toThrow();
    expect(() => sendEvent('meet_me_open')).not.toThrow();
  });
});

describe('case study links (P5.UP.21)', () => {
  const page = 'https://lejliczijad.com/work';

  it('gives the project a link leads to', () => {
    expect(projectSlugFromLink('/work/avicena', page)).toBe('avicena');
    expect(projectSlugFromLink('https://lejliczijad.com/work/kp-bau/', page)).toBe('kp-bau');
  });

  it('ignores other pages, other sites and anchors on the open case study', () => {
    expect(projectSlugFromLink('/work', 'https://lejliczijad.com/')).toBeNull();
    expect(projectSlugFromLink('/contact', page)).toBeNull();
    expect(projectSlugFromLink('https://example.com/work/avicena', page)).toBeNull();
    expect(projectSlugFromLink('#results', 'https://lejliczijad.com/work/avicena')).toBeNull();
  });
});

describe('data-track attributes', () => {
  it('round-trips an event with properties', () => {
    const attributes = trackAttributes('cal_booking_opened', { call: 'intro' });
    expect(attributes).toEqual({ 'data-track': 'cal_booking_opened', 'data-track-call': 'intro' });
    expect(readTrackAttributes(fakeElement(attributes))).toEqual({
      event: 'cal_booking_opened',
      props: { call: 'intro' },
    });
  });

  it('gives no properties for an event without any', () => {
    expect(readTrackAttributes(fakeElement(trackAttributes('meet_me_open')))).toEqual({
      event: 'meet_me_open',
      props: undefined,
    });
  });

  it('ignores unknown event names written into markup', () => {
    expect(readTrackAttributes(fakeElement({ 'data-track': 'anything_else' }))).toBeNull();
    expect(readTrackAttributes(fakeElement({}))).toBeNull();
  });
});
