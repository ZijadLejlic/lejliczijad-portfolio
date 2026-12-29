// Behavior of VideoPlayer (P2.WORK.07). Without JS the native controls are there from the start. With
// JS a large play button stands over the poster until the first play, then the native controls take
// over. Nothing is downloaded before that (`preload="none"`).

import { track } from '@/lib/analytics';
import { onPage, type PageCleanup } from '@/lib/lifecycle';

import {
  VIDEO_PLAYER_ATTR,
  VIDEO_PLAYER_BUTTON_ATTR,
  VIDEO_PLAYER_STATE_ATTR,
} from './video-player';

/** Takes over every player on the page. The returned cleanup stops playback and all listeners. */
export function startVideoPlayers(doc: Document): PageCleanup | undefined {
  const roots = [...doc.querySelectorAll<HTMLElement>(`[${VIDEO_PLAYER_ATTR}]`)];
  if (roots.length === 0) return undefined;
  const listeners = new AbortController();
  const { signal } = listeners;
  const videos: HTMLVideoElement[] = [];

  for (const root of roots) {
    const video = root.querySelector('video');
    const button = root.querySelector<HTMLButtonElement>(`[${VIDEO_PLAYER_BUTTON_ATTR}]`);
    if (!video || !button) continue;
    videos.push(video);
    video.controls = false;
    button.hidden = false;
    root.setAttribute(VIDEO_PLAYER_STATE_ATTR, 'idle');

    button.addEventListener(
      'click',
      () => {
        video.controls = true;
        root.setAttribute(VIDEO_PLAYER_STATE_ATTR, 'started');
        // Move focus before the focused button disappears, so the keyboard stays on the player.
        video.focus({ preventScroll: true });
        button.hidden = true;
        track('video_play', { id: root.getAttribute(VIDEO_PLAYER_ATTR) ?? '' });
        // A refused or failed play leaves the native controls, which say what happened.
        video.play().catch(() => undefined);
      },
      { signal },
    );
    // One video at a time: two soundtracks at once help nobody.
    video.addEventListener(
      'play',
      () => {
        for (const other of videos) if (other !== video) other.pause();
      },
      { signal },
    );
  }

  return () => {
    listeners.abort();
    for (const video of videos) video.pause();
  };
}

export function installVideoPlayers(): void {
  onPage(() => startVideoPlayers(document));
}
