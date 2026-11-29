// Shared types, attribute names and helpers for ProjectCard (P1.DS.14).

export type ProjectCardSize = 'large' | 'small';
export type ProjectCardType = 'app' | 'website' | 'video';
export type ProjectCardFormat = 'full' | 'short';
export type ProjectCardHeadingLevel = 2 | 3 | 4 | 5 | 6;

/** Marks the card root; the hover-preview controller finds cards through it. */
export const PROJECT_CARD_ROOT_ATTR = 'data-project-card';
/** Marks the preview <video>; its `data-src` is copied to `src` only when a preview may play. */
export const PROJECT_CARD_VIDEO_ATTR = 'data-project-card-video';
/** Set on the card root while the preview video is actually playing (CSS fades it in). */
export const PROJECT_CARD_PREVIEW_ATTR = 'data-preview';

/** Most stack tags a card shows; the full stack lives on the case study. */
export const PROJECT_CARD_MAX_TAGS = 3;

const TYPE_LABELS: Record<ProjectCardType, string> = {
  app: 'Web app',
  website: 'Website',
  video: 'Video',
};

const PREVIEW_VIDEO_PATTERN = /^\/[^\s]*\.(?:mp4|webm)(?:\?[^\s]*)?$/;

export function projectTypeLabel(type: ProjectCardType): string {
  return TYPE_LABELS[type];
}

export function projectCardClasses(size: ProjectCardSize): string[] {
  return ['project-card', `project-card--${size}`];
}

/** The first few stack items, enough to read at a glance. */
export function visibleStack(stack: readonly string[]): string[] {
  return stack.slice(0, PROJECT_CARD_MAX_TAGS);
}

/**
 * Cursor state of the media area: video projects show "Play" over the poster, everything else
 * inherits the card's "View" (prd.md §6.3). Never put `play` on the text part of the card, it
 * hides the system pointer.
 */
export function mediaCursor(type: ProjectCardType): 'play' | undefined {
  return type === 'video' ? 'play' : undefined;
}

/** Cards link to case studies on this site, so only root-relative paths are accepted. */
export function assertInternalHref(href: string): string {
  if (!href.startsWith('/') || href.startsWith('//')) {
    throw new Error(`ProjectCard: href must be a root-relative path, got "${href}".`);
  }
  return href;
}

/** Same-origin MP4 or WebM path; anything else fails the build instead of loading unknown media. */
export function assertPreviewVideo(src: string): string {
  if (!PREVIEW_VIDEO_PATTERN.test(src)) {
    throw new Error(
      `ProjectCard: hoverVideo must be a root-relative .mp4 or .webm path, got "${src}".`,
    );
  }
  return src;
}

interface PreviewEnv {
  matchMedia: (query: string) => { matches: boolean };
}

/**
 * Whether a hover preview may start: a hovering fine pointer and no reduced-motion preference.
 * Touch devices never get one, so they never download the video either.
 */
export function previewAllowed(env: PreviewEnv): boolean {
  return (
    env.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !env.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
