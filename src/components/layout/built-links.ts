// Hides links to pages that are not built yet, so no menu leads to a 404 (P1.LAUNCH.03). The link
// appears by itself once its page file lands.
import type { NavLink } from '@/data/nav';
import { hasPublishedPost } from '@/lib/seo/blog-visibility';
import { pageExists } from '@/lib/seo/llms-txt';

const ROUTE_FILES = Object.keys(import.meta.glob('/src/pages/**/*.astro'));

export const HAS_POSTS = hasPublishedPost(
  Object.values(
    import.meta.glob<string>('/src/content/posts/*/index.mdx', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ),
);

export function builtLinks(
  links: readonly NavLink[],
  routeFiles: readonly string[] = ROUTE_FILES,
  hasPosts: boolean = HAS_POSTS,
): NavLink[] {
  return links.filter(
    (link) => (hasPosts || link.href !== '/blog') && pageExists(link.href, routeFiles),
  );
}
