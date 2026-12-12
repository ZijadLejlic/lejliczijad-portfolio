// Umami Cloud tracker (P1.ANL.02, tech.md §15). Pure rules: whether the page gets the script and
// with which attributes. Analytics.astro renders the result; nothing here touches the DOM.
import { site } from '@/data/site';
import type { DeployEnv } from '@/lib/deploy-env';

/** Cloud tracker script. Checked against the live file 2026-12-12. */
export const UMAMI_SCRIPT_SRC = 'https://cloud.umami.is/script.js';

/** Where the Cloud tracker sends events (`/api/send`); CSP connect-src needs it (tech.md §13.3). */
export const UMAMI_EVENT_ORIGIN = 'https://gateway.umami.is';

const WEBSITE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UmamiScript {
  src: string;
  'data-website-id': string;
  /** The tracker only sends from these hostnames, so a production build served elsewhere stays silent. */
  'data-domains': string;
  /** `#anchor` jumps are not separate pages. */
  'data-exclude-hash': 'true';
  /** No stats for visitors whose browser asks not to be tracked. */
  'data-do-not-track': 'true';
}

/**
 * The tracker attributes, or `null` when the page must not load it (any build that is not
 * production). A production build without a valid website ID fails, so the live site never ships
 * without analytics by accident.
 */
export function umamiScript(
  deployEnv: DeployEnv,
  websiteId: string | undefined,
): UmamiScript | null {
  if (deployEnv !== 'production') return null;
  const id = websiteId?.trim() ?? '';
  if (!WEBSITE_ID.test(id)) {
    throw new Error(
      'PUBLIC_UMAMI_WEBSITE_ID is missing or malformed; production builds need the Umami website ID (a UUID).',
    );
  }
  return {
    src: UMAMI_SCRIPT_SRC,
    'data-website-id': id.toLowerCase(),
    'data-domains': new URL(site.url).hostname,
    'data-exclude-hash': 'true',
    'data-do-not-track': 'true',
  };
}
