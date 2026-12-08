import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import Hero from '@/components/sections/Hero.astro';
import MeetMe from '@/components/sections/MeetMe.astro';
import { MEET_ME, meetMeEnabled } from '@/components/sections/meet-me';

// "Meet me" (P1.HOME.03): hidden by the intro video flag, a dialog with a lite video when set.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

describe('meetMeEnabled', () => {
  it('needs a valid 11-character YouTube ID', () => {
    expect(meetMeEnabled(undefined)).toBe(false);
    expect(meetMeEnabled('')).toBe(false);
    expect(meetMeEnabled('short')).toBe(false);
    expect(meetMeEnabled('ddddddddddd')).toBe(true);
  });
});

describe('MeetMe', () => {
  it('renders nothing without an intro video (the flag is off)', async () => {
    const html = await container.renderToString(MeetMe);
    expect(html.trim()).toBe('');
  });

  it('renders a trigger and a named dialog with the lite video and a Book a call CTA', async () => {
    const html = await container.renderToString(MeetMe, { props: { youtubeId: 'ddddddddddd' } });
    expect(html).toMatch(new RegExp(`<button[^>]*data-modal-open="${MEET_ME.modalId}"`));
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toMatch(new RegExp(`<dialog[^>]*id="${MEET_ME.modalId}"`));
    expect(html).toContain('aria-labelledby="meet-me-title"');
    expect(html).toContain('data-lite-youtube');
    expect(html).toContain('data-video-id="ddddddddddd"');
    expect(html).toMatch(/<a[^>]*href="\/contact"[^>]*>[\s\S]*Book a call/);
  });

  it('loads nothing from YouTube in the markup', async () => {
    const html = await container.renderToString(MeetMe, { props: { youtubeId: 'ddddddddddd' } });
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('ytimg.com');
  });
});

describe('Hero with the flag off', () => {
  it('shows no Meet me button or dialog until the video exists', async () => {
    const html = await container.renderToString(Hero);
    expect(html).not.toContain('Meet me');
    expect(html).not.toContain('<dialog');
  });
});
