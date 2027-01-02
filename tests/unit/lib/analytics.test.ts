import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createVideoAnalytics,
  isEventName,
  profilePlatformFromLink,
  projectSlugFromLink,
  readTrackAttributes,
  sendEvent,
  track,
  trackAttributes,
  trackClick,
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
  'estimate_contact_click',
  'estimate_email_sent',
  'lead_magnet_submit',
  'resume_download',
  'video_play',
  'video_completed',
  'profile_link_click',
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
    expect(projectSlugFromLink('/bs/work/avicena', page)).toBe('avicena');
    expect(projectSlugFromLink('https://lejliczijad.com/work/kp-bau/', page)).toBe('kp-bau');
  });

  it('ignores other pages, other sites and anchors on the open case study', () => {
    expect(projectSlugFromLink('/work', 'https://lejliczijad.com/')).toBeNull();
    expect(projectSlugFromLink('/contact', page)).toBeNull();
    expect(projectSlugFromLink('https://example.com/work/avicena', page)).toBeNull();
    expect(projectSlugFromLink('#results', 'https://lejliczijad.com/work/avicena')).toBeNull();
    expect(
      projectSlugFromLink('/work/avicena/', 'https://lejliczijad.com/work/avicena'),
    ).toBeNull();
    expect(
      projectSlugFromLink('/bs/work/avicena', 'https://lejliczijad.com/work/avicena'),
    ).toBeNull();
    expect(projectSlugFromLink('http://[', page)).toBeNull();
  });
});

describe('public profile links', () => {
  const profiles = {
    github: 'https://github.com/owner',
    linkedin: 'https://www.linkedin.com/in/owner',
  };

  it('reports the platform only for the configured profiles', () => {
    expect(profilePlatformFromLink(profiles.github, profiles)).toBe('github');
    expect(profilePlatformFromLink(profiles.linkedin + '/', profiles)).toBe('linkedin');
    expect(profilePlatformFromLink('https://github.com/owner/project', profiles)).toBeNull();
    expect(profilePlatformFromLink('https://example.com/owner', profiles)).toBeNull();
    expect(profilePlatformFromLink(profiles.github, {})).toBeNull();
  });
});

describe('delegated conversion clicks', () => {
  it('keeps the earlier CTA event but makes the estimate contact intent a separate funnel step', () => {
    const umamiTrack = vi.fn();
    win.umami = { track: umamiTrack };
    const marker = readTrackAttributes(
      fakeElement(trackAttributes('cta_book_call_click', { location: 'estimate' })),
    );
    trackClick(
      '/bs/contact#project-consultation',
      'https://lejliczijad.com/bs/estimate',
      marker,
      {},
    );
    expect(umamiTrack.mock.calls).toEqual([
      ['cta_book_call_click', { location: 'estimate' }],
      ['estimate_contact_click', undefined],
    ]);
  });

  it('does not double-count a link explicitly marked for project or profile tracking', () => {
    const umamiTrack = vi.fn();
    win.umami = { track: umamiTrack };
    const page = 'https://lejliczijad.com/';
    const profiles = { github: 'https://github.com/owner' };
    trackClick('/work/avicena', page, null, profiles);
    trackClick(
      '/work/avicena',
      page,
      { event: 'project_open', props: { slug: 'avicena' } },
      profiles,
    );
    trackClick(profiles.github, page, null, profiles);
    trackClick(
      profiles.github,
      page,
      { event: 'profile_link_click', props: { platform: 'github' } },
      profiles,
    );
    expect(umamiTrack.mock.calls).toEqual([
      ['project_open', { slug: 'avicena' }],
      ['project_open', { slug: 'avicena' }],
      ['profile_link_click', { platform: 'github' }],
      ['profile_link_click', { platform: 'github' }],
    ]);
  });
});

describe('media analytics', () => {
  it('records playback and completion once per id and never completes an unplayed video', () => {
    const umamiTrack = vi.fn();
    win.umami = { track: umamiTrack };
    const media = createVideoAnalytics();
    media.ended('project');
    media.played('');
    media.played('project');
    media.played('project');
    media.ended('project');
    media.ended('project');
    media.played('other-video');
    expect(umamiTrack.mock.calls).toEqual([
      ['video_play', { id: 'project' }],
      ['video_completed', { id: 'project' }],
      ['video_play', { id: 'other-video' }],
    ]);
    createVideoAnalytics().played('project');
    expect(umamiTrack).toHaveBeenCalledTimes(4);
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
