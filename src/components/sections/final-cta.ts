// Shared final CTA and Estimate promotion data (P1.HOME.10, P4.REF.08).

import { pageExists } from '@/lib/seo/llms-txt';

export const FINAL_CTA_COPY = {
  title: 'Let’s build something',
  lead: 'Tell me what you need. I’ll tell you plainly how I would build it, and what it takes.',
  homeLead:
    'Tell me what you want to build or improve. Let’s talk through your goals and agree on the next step.',
  estimateLabel: 'Get an estimate',
} as const;

export const ESTIMATE_PATH = '/estimate';

/** True once the /estimate page file exists (route files from `import.meta.glob`). */
export function estimatePageExists(routeFiles: readonly string[]): boolean {
  return pageExists(ESTIMATE_PATH, routeFiles);
}
