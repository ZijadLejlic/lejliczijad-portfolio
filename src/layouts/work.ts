// Pure rules behind the Work listing /work (P1.WORK.01, prd.md §7.2): copy, meta, sort order and the
// JSON-LD graph. Kept out of the .astro files so unit tests cover them without rendering.

import type { ImageMetadata } from 'astro';

import type { VideoAspect } from '@/components/media/video-player';
import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { site } from '@/data/site';
import { assertMeta, type PageMeta } from '@/layouts/lab';
import { WORK_COPY_BS, WORK_META_BS } from '@/i18n/bs/work';
import { inLocale, localePath, type SiteLocale } from '@/lib/i18n';
import { videoUrl } from '@/lib/video';
import {
  breadcrumbList,
  createGraph,
  person,
  videoObject,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const WORK_PATH = '/work';

export const WORK_BREADCRUMBS: readonly BreadcrumbItem[] = workBreadcrumbs('en');

export function workBreadcrumbs(locale: SiteLocale): BreadcrumbItem[] {
  return [{ name: inLocale(locale, 'Work', 'Radovi'), path: localePath(WORK_PATH, locale) }];
}

export const WORK_COPY = {
  eyebrow: 'Selected projects',
  title: 'Work',
  lead: 'Web apps, websites and videos I built for clients. Full case studies walk through the problem, the solution and the result.',
  listLabel: 'Projects',
  videosTitle: 'Videos',
  emptyTitle: 'No case studies available yet',
  emptyText: 'Book a call to ask me about my work.',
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

export function workCopy(locale: SiteLocale) {
  return inLocale(locale, WORK_COPY, WORK_COPY_BS);
}

export function workMeta(locale: SiteLocale): PageMeta {
  return inLocale(locale, WORK_META, assertMeta(WORK_META_BS, 'WORK_META_BS'));
}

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

/** The fields of one video, in a project's `videos` or in the `videos` collection. */
interface VideoSource {
  file: string;
  title: string;
  poster: ImageMetadata;
  aspect: VideoAspect;
  subtitles?: string | undefined;
}

/** One video card on /work. */
export interface WorkVideo extends VideoSource {
  client: string;
  /** Slug of the project the video belongs to; undefined for a video without one. */
  projectSlug?: string | undefined;
}

/**
 * Every video on /work: first the videos of the projects, in listing order, then the ones without
 * a project, by client and title.
 */
export function listVideos(
  projects: readonly (WorkSortable & {
    slug: string;
    client: { name: string };
    videos?: readonly VideoSource[] | undefined;
  })[],
  standalone: readonly (VideoSource & { client: string })[],
): WorkVideo[] {
  const pick = ({ file, title, poster, aspect, subtitles }: VideoSource): VideoSource => ({
    file,
    title,
    poster,
    aspect,
    subtitles,
  });
  return [
    ...sortProjects(projects).flatMap((project) =>
      (project.videos ?? []).map((video) => ({
        ...pick(video),
        client: project.client.name,
        projectSlug: project.slug,
      })),
    ),
    ...[...standalone]
      .sort((a, b) => a.client.localeCompare(b.client) || a.title.localeCompare(b.title))
      .map((video) => ({ ...pick(video), client: video.client })),
  ];
}

/** A video without a project, as /work describes it in JSON-LD (P2.WORK.06). */
export interface WorkGraphVideo {
  client: string;
  file: string;
  title: string;
  description: string;
  poster: { src: string };
  durationSeconds: number;
  addedAt: Date | string;
}

/**
 * Only the videos without a project get a VideoObject here: the others are described on their case
 * study, and one video should not be declared by two pages.
 */
export function workGraph(
  videos: readonly WorkGraphVideo[] = [],
  locale: SiteLocale = 'en',
): JsonLdGraph {
  const path = localePath(WORK_PATH, locale);
  const meta = workMeta(locale);
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(workBreadcrumbs(locale)),
    webPage({
      type: 'CollectionPage',
      path,
      name: meta.title,
      description: meta.description,
      breadcrumb: true,
    }),
    ...videos.map((video) =>
      videoObject({
        path,
        source: { url: videoUrl(video.file) },
        name: `${video.client}: ${video.title}`,
        description: video.description,
        // Without the query Astro adds in dev, so the URL is the same in every build.
        thumbnailUrl: video.poster.src.split(/[?#]/)[0] ?? video.poster.src,
        uploadDate: video.addedAt,
        durationSeconds: video.durationSeconds,
      }),
    ),
  ]);
}
