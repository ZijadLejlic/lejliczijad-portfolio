// Pure helpers for Header (P1.LAY.03): which nav link marks the current page. Kept out of the
// component so the rules are unit-tested without rendering.

/** `page`: this exact page. `true`: a page inside this link's section (a case study under Work). */
export type NavCurrent = 'page' | 'true' | undefined;

/**
 * Canonical form of a path for comparison: no query, fragment, `index.html`, `.html` or trailing
 * slash. With `build.format: 'file'` the build-time pathname arrives as `/about.html`.
 */
export function normalizePath(path: string): string {
  const bare = path.split(/[?#]/)[0] ?? '';
  const trimmed = bare.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  const withoutSlash = trimmed.length > 1 ? trimmed.replace(/\/+$/, '') : trimmed;
  return withoutSlash === '' ? '/' : withoutSlash;
}

/** Value for `aria-current` on the link to `href` while the visitor is on `currentPath`. */
export function navCurrent(currentPath: string, href: string): NavCurrent {
  const current = normalizePath(currentPath);
  const target = normalizePath(href);
  if (current === target) return 'page';
  // The home link ("/") would otherwise match every page.
  if (target !== '/' && current.startsWith(`${target}/`)) return 'true';
  return undefined;
}
