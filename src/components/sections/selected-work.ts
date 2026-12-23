// Home Selected work rules and copy (P1.HOME.05, prd.md §7.1): featured first, at most five,
// in the same order as /work.

import { sortProjects, type WorkSortable } from '@/layouts/work';

export const SELECTED_WORK_MAX = 5;

export const SELECTED_WORK_COPY = {
  eyebrow: 'Selected work',
  title: 'Work I have shipped',
  lead: 'Open a project to see the problem, what I built and what changed.',
  allLabel: 'View all work',
} as const;

/** The page filters drafts before ranking projects. */
export function selectWork<T extends WorkSortable>(projects: readonly T[]): T[] {
  return sortProjects(projects).slice(0, SELECTED_WORK_MAX);
}
