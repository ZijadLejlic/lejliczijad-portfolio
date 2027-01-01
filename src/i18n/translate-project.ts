// Puts the Bosnian texts over an English entry (P5.UP.25). A text without its translation fails the
// build, so no English sentence can slip into a Bosnian page. Pure, so unit tests cover it.
import type { ProjectBs } from '@/content/schemas/projects-bs';

import { VIDEO_TEXTS_BS } from './bs/work';

interface TranslatableProject {
  slug: string;
  client: { industry: string };
  duration?: string | undefined;
  problem?: string | undefined;
  metrics?: readonly { label: string }[] | undefined;
  videos?: readonly { file: string }[] | undefined;
}

type Texts = Omit<ProjectBs, 'industry' | 'metrics' | 'videos'>;

export function translateProject<Project extends TranslatableProject>(
  project: Project,
  bs: ProjectBs | undefined,
): Project & Texts {
  const fail = (problem: string): never => {
    throw new Error(`projects/${project.slug}/bs.mdx: ${problem}`);
  };
  if (!bs) return fail('missing. Every published project needs its Bosnian version.');

  const { industry, metrics: labels = [], videos: videoTexts = {}, ...texts } = bs;
  for (const field of ['duration', 'problem'] as const) {
    if ((project[field] === undefined) !== (texts[field] === undefined)) {
      fail(`"${field}" must be in both languages or in neither.`);
    }
  }
  if (labels.length !== (project.metrics?.length ?? 0)) {
    fail('"metrics" needs one label for every metric in index.mdx.');
  }
  const files = (project.videos ?? []).map(({ file }) => file);
  const unknown = Object.keys(videoTexts).find((file) => !files.includes(file));
  if (unknown) fail(`"videos" has ${unknown}, which is not in index.mdx.`);

  return {
    ...project,
    ...texts,
    client: { ...project.client, industry },
    ...(project.metrics && {
      metrics: project.metrics.map((metric, i) => ({ ...metric, label: labels[i] })),
    }),
    ...(project.videos && {
      videos: project.videos.map((video) => ({
        ...video,
        ...(videoTexts[video.file] ?? fail(`"videos" needs the texts of ${video.file}.`)),
      })),
    }),
  };
}

/** A video without a project; its texts are in i18n/bs/work.ts. */
export function translateVideo<Video extends { id: string }>(video: Video) {
  const texts = VIDEO_TEXTS_BS[video.id];
  if (!texts) throw new Error(`Video "${video.id}" has no Bosnian text (i18n/bs/work.ts).`);
  return { ...video, ...texts };
}
