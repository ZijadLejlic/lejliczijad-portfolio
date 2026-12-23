// Home Selected work rules and copy (P1.HOME.05, prd.md §7.1): the featured projects, at most five,
// in the same order as /work.

import { sortProjects, type WorkSortable } from '@/layouts/work';

export const SELECTED_WORK_MAX = 5;

export const SELECTED_WORK_COPY = {
  eyebrow: 'Selected work',
  title: 'Projects I built for clients',
  lead: 'Open a project to see the problem, what I built and what changed.',
  allLabel: 'View all work',
} as const;

/** Projects marked `featured`, in listing order. Pass published projects only. */
export function selectFeatured<T extends WorkSortable>(projects: readonly T[]): T[] {
  return sortProjects(projects.filter((project) => project.featured)).slice(0, SELECTED_WORK_MAX);
}
