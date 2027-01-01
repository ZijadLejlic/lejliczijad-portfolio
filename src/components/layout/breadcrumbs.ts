// Pure rules for Breadcrumbs (P1.DS.22). The visible trail and the JSON-LD `BreadcrumbList` must
// describe the same path, so both are built from ONE list of items: a page defines it once, passes
// it to `<Breadcrumbs items>` and to `breadcrumbList(items)` in its `@graph` (tech.md §12.2).
import { homeCrumb, type BreadcrumbItem } from '@/lib/seo/schema';

export type { BreadcrumbItem };

export const BREADCRUMBS_LABEL = 'Breadcrumb';
export const HOME_CRUMB: BreadcrumbItem = homeCrumb('/');

export interface Crumb extends BreadcrumbItem {
  /** The last crumb is the page itself: text, not a link, marked `aria-current="page"`. */
  current: boolean;
}

/**
 * Full trail from Home to the current page. `items` start after Home, like `breadcrumbList()`.
 * Throws on bad input so a broken trail fails the build instead of shipping (AGENTS.md §6.2):
 * an empty list (Home has no breadcrumbs), a blank name, or a path that is not root-relative.
 */
export function breadcrumbTrail(items: readonly BreadcrumbItem[]): Crumb[] {
  const last = items.at(-1);
  if (!last) {
    throw new Error('Breadcrumbs needs at least one item after Home; Home itself has none.');
  }
  const all = [homeCrumb(last.path), ...items];
  return all.map((item, index) => {
    if (item.name.trim() === '') throw new Error('Breadcrumbs: an item has an empty name.');
    if (!item.path.startsWith('/') || item.path.startsWith('//')) {
      throw new Error(`Breadcrumbs: "${item.path}" must be a root-relative path.`);
    }
    return { name: item.name.trim(), path: item.path, current: index === all.length - 1 };
  });
}
