// Cheap bot checks for every form endpoint (tech.md §9.1 step 7, P1.CONT.08). They run before the
// rate limit and Turnstile, so obvious bots never cost a counter write or a siteverify call.

/** A human needs at least this long to fill a form; faster submissions are scripted. */
export const MIN_FILL_MS = 3000;

export type SpamReason = 'honeypot' | 'too_fast';

export interface SpamFields {
  /** Hidden honeypot field; a person never sees it, so it must stay empty. */
  website: string;
  /** Milliseconds between the form rendering and submit, measured in the browser. */
  elapsedMs: number;
}

/**
 * Returns why a validated submission looks automated, or `null` when it passes. The caller answers
 * a hit with a fake success (200 `{ ok: true }`), so the bot never learns which check caught it.
 */
export function spamReason(fields: SpamFields): SpamReason | null {
  if (fields.website !== '') return 'honeypot';
  if (fields.elapsedMs < MIN_FILL_MS) return 'too_fast';
  return null;
}
