// Pure rules behind the Work listing /work (P1.WORK.01, prd.md §7.2): copy, meta, sort order and the
// JSON-LD graph. Kept out of the .astro files so unit tests cover them without rendering.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { site } from '@/data/site';
import { assertMeta, type PageMeta } from '@/layouts/lab';
import {
  breadcrumbList,
  createGraph,
  person,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const WORK_PATH = '/work';

export const WORK_BREADCRUMBS: readonly BreadcrumbItem[] = [{ name: 'Work', path: WORK_PATH }];

export const WORK_COPY = {
  eyebrow: 'Selected projects',
  title: 'Work',
  lead: 'Web apps, websites and videos I built for clients. Full case studies walk through the problem, the solution and the result.',
  listLabel: 'Projects',
  emptyTitle: 'Case studies are on their way',
  emptyText:
    'I am writing up my projects right now. In the meantime, book a call and ask me about them.',
  emptyCta: 'Book a call',
} as const;

export const WORK_META: PageMeta = assertMeta(
  {
    title: `Web Development Case Studies and Projects — ${site.name}`,
    description:
      'Web apps, websites and videos by full-stack developer Zijad Lejlić, with case studies that walk through the problem, the solution and the result for clients.',
  },
  'WORK_META',
);

/** The fields of a `projects` entry the listing needs. */
export interface WorkSortable {
  title: string;
  featured: boolean;
  year: number;
  order: number;
}

/**
 * Featured projects first, then newest year first. Ties fall back to `order` (lower first) and
 * then the title, so the order never depends on how the files were read.
 */
export function sortProjects<T extends WorkSortable>(projects: readonly T[]): T[] {
  return [...projects].sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      b.year - a.year ||
      a.order - b.order ||
      a.title.localeCompare(b.title),
  );
}

/**
 * The project after `slug` in listing order (`sortProjects`), wrapping around: the last one leads
 * back to the first (P1.WORK.05). Undefined when there is no other project to show, so a lone
 * case study never links to itself, and for an unknown slug.
 */
export function nextProject<T extends WorkSortable & { slug: string }>(
  projects: readonly T[],
  slug: string,
): T | undefined {
  const sorted = sortProjects(projects);
  const index = sorted.findIndex((project) => project.slug === slug);
  if (index === -1 || sorted.length < 2) return undefined;
  return sorted[(index + 1) % sorted.length];
}

export function workGraph(): JsonLdGraph {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(WORK_BREADCRUMBS),
    webPage({
      type: 'CollectionPage',
      path: WORK_PATH,
      name: WORK_META.title,
      description: WORK_META.description,
      breadcrumb: true,
    }),
  ]);
}
