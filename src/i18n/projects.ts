// Projects and videos in the language of the page (P5.UP.25). Drafts are built for dev and preview,
// never for production.
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

import { isPublished } from '@/layouts/case-study';
import { isProduction } from '@/lib/deploy-env';
import type { SiteLocale } from '@/lib/i18n';

import { translateProject, translateVideo } from './translate-project';

export type Project = CollectionEntry<'projects'>['data'];
export type Video = CollectionEntry<'videos'>['data'];

export async function publishedProjects(locale: SiteLocale): Promise<Project[]> {
  const projects = (
    await getCollection('projects', ({ data }) => isPublished(data, isProduction))
  ).map(({ data }) => data);
  if (locale === 'en') return projects;
  return Promise.all(
    projects.map(async (project) =>
      translateProject(project, (await getEntry('projectsBs', project.slug))?.data),
    ),
  );
}

export async function listedVideos(locale: SiteLocale): Promise<Video[]> {
  const videos = (await getCollection('videos')).map(({ data }) => data);
  return locale === 'en' ? videos : videos.map(translateVideo);
}
