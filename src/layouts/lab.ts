// Pure rules behind the Lab pages (prd.md §7.7): the listing /lab (minimal until P2.PAGES.06) and one
// page per experiment, /lab/<slug> (P2.PAGES.09 brought the template). Kept out of the .astro files
// so unit tests cover paths, meta lengths and the JSON-LD without rendering.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { site } from '@/data/site';
import { ogImagePath } from '@/lib/seo/og';
import {
  breadcrumbList,
  createGraph,
  creativeWork,
  entityId,
  person,
  webPage,
  webSite,
  type IsoDateInput,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const LAB_PATH = '/lab';

/** tech.md §12.1: title ≤ 60 characters, description 140–160. */
export const META_TITLE_MAX = 60;
export const META_DESCRIPTION_MIN = 140;
export const META_DESCRIPTION_MAX = 160;

export function labPath(slug: string): string {
  return `${LAB_PATH}/${slug}`;
}

export const LAB_INDEX_BREADCRUMBS: readonly BreadcrumbItem[] = [{ name: 'Lab', path: LAB_PATH }];

export function labBreadcrumbs(title: string, slug: string): BreadcrumbItem[] {
  return [...LAB_INDEX_BREADCRUMBS, { name: title, path: labPath(slug) }];
}

export interface PageMeta {
  title: string;
  description: string;
}

/** Throws unless the title and description fit tech.md §12.1; `where` names the source. */
export function assertMeta(meta: PageMeta, where: string): PageMeta {
  if (meta.title.length > META_TITLE_MAX) {
    throw new Error(`${where}: <title> is ${meta.title.length} characters, max ${META_TITLE_MAX}.`);
  }
  const length = meta.description.length;
  if (length < META_DESCRIPTION_MIN || length > META_DESCRIPTION_MAX) {
    throw new Error(
      `${where}: meta description is ${length} characters, needs ${META_DESCRIPTION_MIN}–${META_DESCRIPTION_MAX}.`,
    );
  }
  return meta;
}

export const LAB_INDEX_COPY = {
  eyebrow: 'Experiments',
  title: 'Lab',
  lead: 'Small experiments from building this site. Each one opens up a piece of how it works, and you can try it yourself.',
  listLabel: 'Experiments',
} as const;

export const LAB_INDEX_META: PageMeta = assertMeta(
  {
    title: `Lab: WebGL Experiments — ${site.name}`,
    description:
      'Experiments from building lejliczijad.com by full-stack developer Zijad Lejlić: interactive pages that show how the visuals and tools behind the site work.',
  },
  'LAB_INDEX_META',
);

/** Meta of an experiment page: "<title> — Zijad Lejlić" and the entry's description. */
export function labEntryMeta(entry: {
  slug: string;
  title: string;
  description: string;
}): PageMeta {
  return assertMeta(
    { title: `${entry.title} — ${site.name}`, description: entry.description },
    `lab/${entry.slug}.mdx`,
  );
}

/** Newest first, then by title, so the order is stable. */
export function sortExperiments<T extends { title: string; publishedAt: Date }>(entries: T[]): T[] {
  return [...entries].sort(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.title.localeCompare(b.title),
  );
}

export function labIndexGraph(): JsonLdGraph {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(LAB_INDEX_BREADCRUMBS),
    webPage({
      type: 'CollectionPage',
      path: LAB_PATH,
      name: LAB_INDEX_META.title,
      description: LAB_INDEX_META.description,
      breadcrumb: true,
    }),
  ]);
}

export interface LabEntryGraphInput {
  slug: string;
  title: string;
  description: string;
  tech: readonly string[];
  publishedAt: IsoDateInput;
}

export function labEntryGraph(entry: LabEntryGraphInput): JsonLdGraph {
  const path = labPath(entry.slug);
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(labBreadcrumbs(entry.title, entry.slug)),
    creativeWork({
      path,
      name: entry.title,
      description: entry.description,
      // The page's generated OG card (P1.SEO.03): a stable URL in every build, unlike the cover,
      // whose dev URL carries a query string.
      image: ogImagePath(path),
      datePublished: entry.publishedAt,
      keywords: [...entry.tech],
    }),
    webPage({
      path,
      name: entry.title,
      description: entry.description,
      breadcrumb: true,
      mainEntity: entityId(path, 'project'),
      datePublished: entry.publishedAt,
    }),
  ]);
}
