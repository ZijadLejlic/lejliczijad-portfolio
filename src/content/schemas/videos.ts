// Contract for `src/content/videos/<id>.json` (tech.md §5.2): finished client videos that have no
// project of their own (P2.WORK.05). They are listed on /work after the videos of the projects.

import type { z } from 'astro/zod';

import { videoShape } from './projects';
import { kebabCase, strictObject, text } from './shared';

const FILE = 'videos.ts';

export interface VideoSchemaDeps<Image extends z.ZodType> {
  /** `image()`: the poster next to the JSON file. */
  image: () => Image;
}

export function videoSchema<Image extends z.ZodType>({ image }: VideoSchemaDeps<Image>) {
  return strictObject(FILE, {
    id: kebabCase('id', 'edo-barber'),
    client: text('client'),
    ...videoShape(image),
  });
}
