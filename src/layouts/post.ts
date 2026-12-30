// Pure rules behind the article template (P2.BLOG.02, prd.md §7.8): paths, reading time, table of
// contents, related posts, dates and the JSON-LD graph. Kept out of the .astro files so unit tests
// cover them without rendering.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { site } from '@/data/site';
import { ogImagePath } from '@/lib/seo/og';
import {
  blogPosting,
  breadcrumbList,
  createGraph,
  entityId,
  person,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const BLOG_PATH = '/blog';
/** The lead magnet landing page (prd.md §7.13, P2.LEAD). The block stays hidden until it exists. */
export const LEAD_MAGNET_PATH = '/guide/web-app-cost';

export function postPath(slug: string): string {
  return `${BLOG_PATH}/${slug}`;
}

export function postBreadcrumbs(title: string, slug: string): BreadcrumbItem[] {
  return [
    { name: 'Blog', path: BLOG_PATH },
    { name: title, path: postPath(slug) },
  ];
}

/** Drafts are built for dev and preview, never for production (same rule as case studies). */
export function isPublishedPost(post: { draft: boolean }, production: boolean): boolean {
  return !production || !post.draft;
}

// --- Reading time ----------------------------------------------------------------------------

/** Adult reading speed for technical prose; a round, defensible number rather than a measured one. */
export const WORDS_PER_MINUTE = 220;

/** Words a reader actually reads: code blocks, imports and markup are left out. */
export function countReadableWords(source: string): number {
  const text = source
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1\s*$/gm, ' ')
    .replace(/^\s*(import|export)\s.*$/gm, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_#>|~-]/g, ' ');
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** Whole minutes, never below 1. */
export function readingMinutes(source: string): number {
  return Math.max(1, Math.ceil(countReadableWords(source) / WORDS_PER_MINUTE));
}

export function readingTimeLabel(minutes: number): string {
  return `${minutes} min read`;
}

// --- Dates -----------------------------------------------------------------------------------

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** "Dec 15, 2026". UTC, because frontmatter dates are plain days (YYYY-MM-DD). */
export function formatPostDate(date: Date): string {
  return DATE_FORMAT.format(date);
}

/** `datetime` attribute: the day, `YYYY-MM-DD`. */
export function postDateTime(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The "Updated" date is shown only when it is a later day than the publish date. */
export function showUpdated(publishedAt: Date, updatedAt: Date | undefined): updatedAt is Date {
  return updatedAt !== undefined && postDateTime(updatedAt) > postDateTime(publishedAt);
}

// --- Table of contents -----------------------------------------------------------------------

export interface TocHeading {
  depth: number;
  slug: string;
  text: string;
}

export interface TocItem {
  depth: 2 | 3;
  slug: string;
  text: string;
}

/** A contents list for a post with one or two sections is noise. */
export const MIN_TOC_ITEMS = 3;

/** `##` and `###` of the MDX body, in order; the whole list is empty when it would be too short. */
export function tocItems(headings: readonly TocHeading[]): TocItem[] {
  const items: TocItem[] = [];
  for (const heading of headings) {
    if (heading.depth !== 2 && heading.depth !== 3) continue;
    items.push({ depth: heading.depth, slug: heading.slug, text: heading.text.trim() });
  }
  return items.length >= MIN_TOC_ITEMS ? items : [];
}

// --- Related posts ---------------------------------------------------------------------------

export const RELATED_POSTS_MAX = 3;

interface RelatedCandidate {
  slug: string;
  tags: readonly string[];
  publishedAt: Date;
}

/**
 * Up to `max` other posts: most shared tags first, newest first among equals. Posts that share no
 * tag still fill the list, so a young blog does not show an empty section.
 */
export function relatedPosts<T extends RelatedCandidate>(
  all: readonly T[],
  current: RelatedCandidate,
  max: number = RELATED_POSTS_MAX,
): T[] {
  const tags = new Set(current.tags);
  const shared = (post: T) => post.tags.filter((tag) => tags.has(tag)).length;
  return all
    .filter((post) => post.slug !== current.slug)
    .sort(
      (a, b) =>
        shared(b) - shared(a) ||
        b.publishedAt.getTime() - a.publishedAt.getTime() ||
        a.slug.localeCompare(b.slug),
    )
    .slice(0, max);
}

/** Site paths a post links to in its MDX body, without the query or the fragment. */
export function linkedPaths(body: string): Set<string> {
  return new Set([...body.matchAll(/\]\((\/[^)\s?#]*)/g)].map((match) => match[1] ?? ''));
}

/**
 * Newest posts whose body links to `path`, a case study or a service page (P2.SEO.04). The article's
 * own links decide, so the link back appears by itself when the post is published.
 */
export function articlesLinkingTo<T extends { publishedAt: Date }>(
  entries: readonly { data: T; body?: string | undefined }[],
  path: string,
  max: number = RELATED_POSTS_MAX,
): (T & { minutes: number })[] {
  return entries
    .filter((entry) => linkedPaths(entry.body ?? '').has(path))
    .map((entry) => ({ ...entry.data, minutes: readingMinutes(entry.body ?? '') }))
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
    .slice(0, max);
}

// --- Copy ------------------------------------------------------------------------------------

export const POST_COPY = {
  tocLabel: 'Table of contents',
  tocTitle: 'On this page',
  relatedTitle: 'Keep reading',
  cta: {
    title: 'Have a project in mind?',
    text: 'Tell me what you want to build. I reply within one business day.',
    button: 'Book a call',
    href: '/contact',
  },
  // Hidden until /guide/web-app-cost exists. It shows on every article, so it cannot say that the
  // article is about costs.
  leadMagnet: {
    eyebrow: 'Free guide',
    title: 'How Much Does a Custom Web App Cost in 2027?',
    text: 'Planning a web app? See what it costs and what moves the price, in a free PDF.',
    button: 'Get the guide',
    href: LEAD_MAGNET_PATH,
  },
} as const;

// --- JSON-LD ---------------------------------------------------------------------------------

export interface PostGraphInput {
  slug: string;
  title: string;
  description: string;
  publishedAt: Date;
  updatedAt?: Date;
  tags: readonly string[];
  keywords: readonly string[];
}

export function postGraph(post: PostGraphInput): JsonLdGraph {
  const path = postPath(post.slug);
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(postBreadcrumbs(post.title, post.slug)),
    blogPosting({
      path,
      headline: post.title,
      description: post.description,
      // The generated OG card: a stable URL in every build, unlike the cover (P1.SEO.03).
      image: ogImagePath(path),
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      keywords: [...new Set([...post.tags, ...post.keywords])],
    }),
    webPage({
      path,
      name: post.title,
      description: post.description,
      breadcrumb: true,
      mainEntity: entityId(path, 'post'),
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
    }),
  ]);
}

/** Author line: the site owner, who writes every post. */
export const POST_AUTHOR = { name: site.name, jobTitle: site.jobTitle } as const;
