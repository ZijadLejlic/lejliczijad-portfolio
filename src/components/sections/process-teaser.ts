// Home Process teaser data and rules (P1.HOME.09, prd.md §7.1): five steps and a link to /process.
// The full page (six phases, P2.PAGES.01) does not exist in v1, and a link to a missing page is a
// dead link, so the link renders only once the page file is in `src/pages` (`processPageExists()`).
// Until then the section stands on its own. Step names follow the phases in prd.md §7.6; Launch and
// Support share one step here, so the teaser stays at five.

import { pageExists } from '@/lib/seo/llms-txt';

export interface ProcessStep {
  name: string;
  /** What happens and what the client gets, in one plain sentence. No durations or prices. */
  description: string;
}

export const PROCESS_TEASER_COPY = {
  eyebrow: 'Process',
  title: 'How we work together',
  lead: 'You’ll review the design before I start coding and see a working demo each week.',
  linkLabel: 'See the full process',
} as const;

export const PROCESS_PATH = '/process';

export const PROCESS_STEPS: readonly ProcessStep[] = [
  {
    name: 'Discovery call',
    description: 'We talk through your goals, your users and what success looks like.',
  },
  {
    name: 'Proposal & estimate',
    description: 'You get a clear scope, a fixed quote and a plan before anything is built.',
  },
  {
    name: 'Design',
    description: 'Sketches and wireframes first, so you can react before development starts.',
  },
  {
    name: 'Development',
    description: 'I build in small steps and show you a working demo every week.',
  },
  {
    name: 'Launch & support',
    description: 'We go live together, and I stay available to fix and improve afterward.',
  },
];

/** True once the /process page file exists (route files from `import.meta.glob`). */
export function processPageExists(routeFiles: readonly string[]): boolean {
  return pageExists(PROCESS_PATH, routeFiles);
}
