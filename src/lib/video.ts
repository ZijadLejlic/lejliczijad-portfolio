// Self-hosted project videos (P2.WORK.07, ADR-029). The files are in public/video/, but the page
// plays them from /media/<file>: Cloudflare static assets ignore `Range` and always answer 200, and
// Safari on iPhone refuses to play a video from a server that does so. The Worker route
// (src/pages/media/[file].ts) reads the same file and answers 206.

/** Folder under public/ that holds the MP4 files and their subtitles. */
export const VIDEO_ASSET_DIR = '/video';

/** Kebab-case name plus .mp4; no folders, so a name can never leave the video folder. */
export const VIDEO_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.mp4$/;

/** English subtitles next to the video, e.g. `aligner-wear-time.en.vtt`. */
export const SUBTITLES_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.en\.vtt$/;

/** URL the player and the JSON-LD use. */
export function videoUrl(file: string): string {
  if (!VIDEO_FILE.test(file))
    throw new Error(`"${file}" is not a video file name (kebab-case.mp4).`);
  return `/media/${file}`;
}

/** Subtitles are small and read in one piece, so the static file is enough. */
export function subtitlesUrl(file: string): string {
  if (!SUBTITLES_FILE.test(file))
    throw new Error(`"${file}" is not a subtitles file (name.en.vtt).`);
  return `${VIDEO_ASSET_DIR}/${file}`;
}
