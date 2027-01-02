// Behavior of VideoPlayer (P2.WORK.07). Without JS a <noscript> video has the native controls. With JS
// a large play button stands over the poster until the first play, then the native controls take over.
// The video has no `src` before that, so no browser can ask for the file early.

import { createVideoAnalytics } from '@/lib/analytics';
import { onPage, type PageCleanup } from '@/lib/lifecycle';

import {
  VIDEO_PLAYER_ATTR,
  VIDEO_PLAYER_BUTTON_ATTR,
  VIDEO_PLAYER_NAME_ATTR,
  VIDEO_PLAYER_SRC_ATTR,
  VIDEO_PLAYER_STATE_ATTR,
} from './video-player';

/** Takes over every player on the page. The returned cleanup stops playback and all listeners. */
export function startVideoPlayers(doc: Document): PageCleanup | undefined {
  const roots = [...doc.querySelectorAll<HTMLElement>(`[${VIDEO_PLAYER_ATTR}]`)];
  if (roots.length === 0) return undefined;
  const listeners = new AbortController();
  const { signal } = listeners;
  const videos: HTMLVideoElement[] = [];
  const analytics = createVideoAnalytics();

  for (const root of roots) {
    const video = root.querySelector('video');
    const button = root.querySelector<HTMLButtonElement>(`[${VIDEO_PLAYER_BUTTON_ATTR}]`);
    const src = video?.getAttribute(VIDEO_PLAYER_SRC_ATTR);
    if (!video || !button || !src) continue;
    videos.push(video);
    const id = root.getAttribute(VIDEO_PLAYER_ATTR) ?? '';
    button.hidden = false;
    root.setAttribute(VIDEO_PLAYER_STATE_ATTR, 'idle');

    button.addEventListener(
      'click',
      () => {
        video.src = src;
        video.controls = true;
        video.setAttribute('aria-label', video.getAttribute(VIDEO_PLAYER_NAME_ATTR) ?? '');
        root.setAttribute(VIDEO_PLAYER_STATE_ATTR, 'started');
        // Move focus before the focused button disappears, so the keyboard stays on the player.
        video.focus({ preventScroll: true });
        button.hidden = true;
        // A refused or failed play leaves the native controls, which say what happened.
        video.play().catch(() => undefined);
      },
      { signal },
    );
    // A click can fail to start playback (e.g. an unsupported codec); only a media signal counts.
    video.addEventListener('playing', () => analytics.played(id), { signal });
    video.addEventListener('ended', () => analytics.ended(id), { signal });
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

/** Pauses whatever plays, e.g. when a filter hides the card. The position stays. */
export function pauseVideoPlayers(root: ParentNode): void {
  for (const video of root.querySelectorAll<HTMLVideoElement>(`[${VIDEO_PLAYER_ATTR}] > video`)) {
    video.pause();
  }
}

let installed = false;

export function installVideoPlayers(): void {
  if (installed) return;
  installed = true;
  onPage(() => startVideoPlayers(document));
}
