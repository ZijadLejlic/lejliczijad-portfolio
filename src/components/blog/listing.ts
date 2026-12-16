// Data shape shared by the Blog listing components (P2.BLOG.01).

import type { ImageMetadata } from 'astro';

/** What a card needs of a post, plus the reading time computed from its MDX body. */
export interface ListedPost {
  slug: string;
  title: string;
  description: string;
  publishedAt: Date;
  tags: readonly string[];
  cover: ImageMetadata;
  coverAlt: string;
  minutes: number;
}
