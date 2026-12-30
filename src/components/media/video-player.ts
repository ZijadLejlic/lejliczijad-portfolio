// Shared constants of VideoPlayer (P2.WORK.07). The behavior is in video-player-controller.ts; styles
// in src/styles/video-player.css.

export const VIDEO_ASPECTS = ['portrait', 'landscape'] as const;
export type VideoAspect = (typeof VIDEO_ASPECTS)[number];

/** On the root of every player; the controller finds it with this. */
export const VIDEO_PLAYER_ATTR = 'data-video-player';

/** On the big play button, hidden until the controller takes over from the native controls. */
export const VIDEO_PLAYER_BUTTON_ATTR = 'data-video-player-button';

/** The video's address, which becomes its `src` on the first play. */
export const VIDEO_PLAYER_SRC_ATTR = 'data-video-player-src';

/** The video's name, which becomes its `aria-label` together with the controls. */
export const VIDEO_PLAYER_NAME_ATTR = 'data-video-player-name';

/** `static` without JS, then `idle` (poster and button) and `started` (native controls). */
export const VIDEO_PLAYER_STATE_ATTR = 'data-video-player-state';
