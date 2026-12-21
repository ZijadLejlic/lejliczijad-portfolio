// Pure rules behind the Blog listing (P2.BLOG.01, prd.md §7.8): order, pagination, tag pages, paths,
// meta and the JSON-LD graph. Kept out of the .astro files so unit tests cover them without rendering.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { site } from '@/data/site';
import {
  META_DESCRIPTION_MAX,
  META_DESCRIPTION_MIN,
  assertMeta,
  type PageMeta,
} from '@/layouts/lab';
import { BLOG_PATH } from '@/layouts/post';
import {
  createGraph,
  person,
  webPage,
  webSite,
  breadcrumbList,
  type JsonLdGraph,
} from '@/lib/seo/schema';

/** prd.md P2.BLOG.01: twelve posts a page. */
export const POSTS_PER_PAGE = 12;

// --- Order and pagination ----------------------------------------------------------------------

interface Sortable {
  slug: string;
  publishedAt: Date;
}

/** Newest first; the slug breaks ties so the order is stable between builds. */
export function sortPosts<T extends Sortable>(posts: readonly T[]): T[] {
  return [...posts].sort(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.slug.localeCompare(b.slug),
  );
}

export interface PostPage<T> {
  /** 1-based. */
  page: number;
  totalPages: number;
  items: T[];
}

/** Always at least one page, so an empty blog still has a `/blog` with an empty state. */
export function paginate<T>(items: readonly T[], perPage: number = POSTS_PER_PAGE): PostPage<T>[] {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  return Array.from({ length: totalPages }, (_, index) => ({
    page: index + 1,
    totalPages,
    items: items.slice(index * perPage, (index + 1) * perPage),
  }));
}

// --- Paths -------------------------------------------------------------------------------------

/** Page 1 lives at the section root; later pages at `<root>/page/<n>` (no clash with a post slug). */
function pagedPath(root: string, page: number): string {
  return page <= 1 ? root : `${root}/page/${page}`;
}

export function blogPagePath(page: number): string {
  return pagedPath(BLOG_PATH, page);
}

export function tagRoot(tag: string): string {
  return `${BLOG_PATH}/tag/${tag}`;
}

export function tagPagePath(tag: string, page: number): string {
  return pagedPath(tagRoot(tag), page);
}

/** The `[...page]` route parameter of a page: empty (undefined) for page 1, `page/<n>` after. */
export function pageParam(page: number): string | undefined {
  return page <= 1 ? undefined : `page/${page}`;
}

// --- Tags --------------------------------------------------------------------------------------

export interface TagCount {
  tag: string;
  count: number;
}

/** Every tag in use with its post count: most used first, then alphabetical. */
export function tagCounts(posts: readonly { tags: readonly string[] }[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function postsWithTag<T extends { tags: readonly string[] }>(
  posts: readonly T[],
  tag: string,
): T[] {
  return posts.filter((post) => post.tags.includes(tag));
}

// --- Breadcrumbs, copy, meta -------------------------------------------------------------------

export interface ListingContext {
  /** Set on a tag page. */
  tag?: string;
  page: number;
  totalPages: number;
}

export function listingPath({ tag, page }: Pick<ListingContext, 'tag' | 'page'>): string {
  return tag === undefined ? blogPagePath(page) : tagPagePath(tag, page);
}

export function listingBreadcrumbs({
  tag,
  page,
}: Pick<ListingContext, 'tag' | 'page'>): BreadcrumbItem[] {
  const crumbs: BreadcrumbItem[] = [{ name: 'Blog', path: BLOG_PATH }];
  if (tag !== undefined) crumbs.push({ name: tag, path: tagRoot(tag) });
  if (page > 1) crumbs.push({ name: `Page ${page}`, path: listingPath({ tag, page }) });
  return crumbs;
}

export const BLOG_COPY = {
  eyebrow: 'Insights',
  title: 'Blog',
  lead: 'Notes on building, buying and running custom web software, written from real projects.',
  tagTitle: (tag: string) => `Posts tagged ${tag}`,
  tagLead: (tag: string) => `Everything I have written about ${tag}, newest first.`,
  filterLabel: 'Filter by topic',
  filterAll: 'All posts',
  listLabel: 'Posts',
  paginationLabel: 'Pagination',
  previous: 'Newer posts',
  next: 'Older posts',
  empty: 'The first articles are on the way. Check back soon.',
  emptyTag: 'No posts with this tag yet.',
  allLink: 'All posts',
} as const;

const INDEX_META: PageMeta = assertMeta(
  {
    title: `Web Development Blog: Insights — ${site.name}`,
    description:
      'Articles by full-stack developer Zijad Lejlić on building and buying custom web software: costs, booking systems and lessons from real client projects.',
  },
  'BLOG_INDEX_META',
);

/** Also the RSS channel description (src/pages/rss.xml.ts). */
export const BLOG_DESCRIPTION = INDEX_META.description;

/** Meta of a listing page. Later pages say which page they are, so titles stay unique. */
export function listingMeta({ tag, page }: Pick<ListingContext, 'tag' | 'page'>): PageMeta {
  const suffix = page > 1 ? ` (page ${page})` : '';
  if (tag === undefined) {
    return {
      title: `Web Development Blog: Insights${suffix} — ${site.name}`,
      description: INDEX_META.description,
    };
  }
  // The tag is part of the text, so the length varies: take the first wording that fits 140–160.
  const wordings = [
    `Articles tagged ${tag} by full-stack developer Zijad Lejlić: practical notes on building, buying and running custom web software, newest first.`,
    `Articles tagged ${tag} by full-stack developer Zijad Lejlić: practical notes on building, buying and running custom web software.`,
    `Articles tagged ${tag} by full-stack developer Zijad Lejlić on building and buying custom web software.`,
    `Articles tagged ${tag} by full-stack developer Zijad Lejlić: notes on building and buying custom web software, newest first.`,
  ];
  const fits = (text: string) =>
    text.length >= META_DESCRIPTION_MIN && text.length <= META_DESCRIPTION_MAX;
  return assertMeta(
    {
      title: `${tag}: Blog${suffix} — ${site.name}`,
      description: wordings.find(fits) ?? wordings[0] ?? '',
    },
    `blog tag "${tag}"`,
  );
}

// --- JSON-LD -----------------------------------------------------------------------------------

export function listingGraph(context: Pick<ListingContext, 'tag' | 'page'>): JsonLdGraph {
  const path = listingPath(context);
  const meta = listingMeta(context);
  const title = context.tag === undefined ? BLOG_COPY.title : BLOG_COPY.tagTitle(context.tag);
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(listingBreadcrumbs(context)),
    webPage({
      path,
      name: title,
      description: meta.description,
      type: 'CollectionPage',
      breadcrumb: true,
    }),
  ]);
}
