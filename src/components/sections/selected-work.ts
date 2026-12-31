// Home Selected work rules and copy (P1.HOME.05, prd.md §7.1): featured first, at most five,
// with the two featured case studies pinned on Home only.

import { sortProjects, type WorkSortable } from '@/layouts/work';

export const SELECTED_WORK_MAX = 5;

/** Anchor of the project list; the hero's View work button jumps here. */
export const SELECTED_WORK_ID = 'selected-work';

export const SELECTED_WORK_COPY = {
  eyebrow: 'Selected work',
  title: 'Work I have shipped',
  allLabel: 'View all work',
} as const;

/** The page filters drafts before ranking projects. */
const SPOTLIGHTS = ['avicena', 'karamujic-petrol'];
export const SPOTLIGHT_COUNT = SPOTLIGHTS.length;

export function selectWork<T extends WorkSortable & { slug: string }>(projects: readonly T[]): T[] {
  const ranked = sortProjects(projects);
  const pinned = SPOTLIGHTS.flatMap((slug) =>
    ranked.filter((item) => item.featured && item.slug === slug),
  );
  return [...pinned, ...ranked.filter((item) => !pinned.includes(item))].slice(
    0,
    SELECTED_WORK_MAX,
  );
}
