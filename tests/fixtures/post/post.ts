// Demo frontmatter for the article harness at /_dev/post (P2.BLOG.02). Shaped like a `posts` entry
// after the schema ran; demo content only: no real article, number or quote. body.mdx next to it
// has every block of the template (headings, list, quote, code, table).
import type { CollectionEntry } from 'astro:content';

import dashboard from '../case-study/images/screen-dashboard.png';
import calendar from '../case-study/images/screen-calendar.png';

type Post = CollectionEntry<'posts'>['data'];

export const DEMO_POST: Post = {
  title: 'Demo article: how a long title wraps on a narrow screen',
  slug: 'demo-article',
  description: 'Demo description of the article, shown under the title and on cards.',
  publishedAt: new Date('2026-12-01'),
  updatedAt: new Date('2026-12-10'),
  tags: ['demo', 'web-apps'],
  cover: dashboard,
  coverAlt: 'Demo dashboard with placeholder charts',
  draft: true,
  seo: {
    title: 'Demo article: a post template — Zijad Lejlić',
    description:
      'Demo meta description for the article harness. It only exists to exercise the article layout and is never built for production at all.',
    keywords: ['demo'],
  },
};

export const DEMO_RELATED: Post[] = [
  {
    ...DEMO_POST,
    title: 'Demo related article one',
    slug: 'demo-related-one',
    publishedAt: new Date('2026-11-20'),
    updatedAt: undefined,
    cover: calendar,
  },
  {
    ...DEMO_POST,
    title: 'Demo related article two',
    slug: 'demo-related-two',
    publishedAt: new Date('2026-11-05'),
    updatedAt: undefined,
    cover: calendar,
  },
];
