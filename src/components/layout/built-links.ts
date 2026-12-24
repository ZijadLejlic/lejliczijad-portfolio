// Hides links to pages that are not built yet, so no menu leads to a 404 (P1.LAUNCH.03). The link
// appears by itself once its page file lands.
import type { NavLink } from '@/data/nav';
import { pageExists } from '@/lib/seo/llms-txt';

const ROUTE_FILES = Object.keys(import.meta.glob('/src/pages/**/*.astro'));

export function builtLinks(
  links: readonly NavLink[],
  routeFiles: readonly string[] = ROUTE_FILES,
): NavLink[] {
  return links.filter((link) => pageExists(link.href, routeFiles));
}
