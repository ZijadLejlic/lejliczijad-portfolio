// Home final CTA data and rules (P1.HOME.10, prd.md §7.1 item 9): "Let's build something" with
// Book a call and Estimate. A link to a missing page is a dead link, so the Estimate button renders
// only when the page file is in `src/pages` (`estimatePageExists()`).

import { pageExists } from '@/lib/seo/llms-txt';

export const FINAL_CTA_COPY = {
  title: 'Let’s build something',
  lead: 'Tell me what you need. I’ll tell you plainly how I would build it, and what it takes.',
  homeLead:
    'Book a call to talk through your project, or use the calculator to get a rough estimate.',
  estimateLabel: 'Get an estimate',
} as const;

export const ESTIMATE_PATH = '/estimate';

/** True once the /estimate page file exists (route files from `import.meta.glob`). */
export function estimatePageExists(routeFiles: readonly string[]): boolean {
  return pageExists(ESTIMATE_PATH, routeFiles);
}
