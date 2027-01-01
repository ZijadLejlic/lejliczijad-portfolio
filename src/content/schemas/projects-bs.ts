// Frontmatter contract for `src/content/projects/<slug>/bs.mdx` (P5.UP.25, tech.md §5.1): the
// Bosnian texts of a project. Everything that is not text (images, dates, stack, links) stays only
// in `index.mdx`, so the two languages cannot disagree about a fact. The limits are those of the
// English fields.
import { z } from 'astro/zod';

import { projectSchema } from './projects';

const required = (field: string) =>
  z
    .string({ error: `${field} is required.` })
    .trim()
    .min(1, { error: `${field} is required.` });

export function projectBsSchema() {
  const { shape } = projectSchema({
    image: () => z.unknown(),
    clientRef: z.unknown(),
    testimonialRef: z.unknown(),
  });
  return z.strictObject({
    title: shape.title,
    heading: shape.heading,
    industry: required('industry'),
    duration: shape.duration,
    role: shape.role,
    cardDescription: shape.cardDescription,
    problem: shape.problem,
    summary: shape.summary,
    outcome: shape.outcome,
    callQuestion: shape.callQuestion,
    /** Labels of `metrics`, in the same order; the numbers stay in index.mdx. */
    metrics: z.array(required('metrics label')).optional(),
    coverAlt: shape.coverAlt,
    thumbAlt: shape.thumbAlt,
    /** Texts of `videos`, by file name. */
    videos: z
      .record(
        z.string(),
        z.strictObject({
          title: required('videos.title'),
          description: required('videos.description'),
        }),
      )
      .optional(),
    seo: shape.seo,
  });
}

export type ProjectBs = z.output<ReturnType<typeof projectBsSchema>>;
