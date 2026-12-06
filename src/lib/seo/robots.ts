// robots.txt body (P1.SEO.02, tech.md §4 and §12.3). Pure so the rules are unit-testable; the
// route in src/pages/robots.txt.ts only supplies the deploy environment and the site URL.

export interface RobotsInput {
  /** True only for the production deploy; every other environment blocks all crawlers. */
  production: boolean;
  /** Origin without a trailing slash, e.g. `https://lejliczijad.com`. */
  siteUrl: string;
}

/** Sitemap index written by @astrojs/sitemap (P1.SEO.01). */
export const SITEMAP_INDEX_PATH = '/sitemap-index.xml';

export function buildRobotsTxt({ production, siteUrl }: RobotsInput): string {
  if (!production) {
    // Previews and local builds must never reach search results. A sitemap link would invite
    // crawlers to the production URLs it lists, so none is given here.
    return ['User-agent: *', 'Disallow: /', ''].join('\n');
  }
  return [
    'User-agent: *',
    'Allow: /',
    // The API has nothing to index; keep crawlers off it.
    'Disallow: /api/',
    '',
    `Sitemap: ${siteUrl}${SITEMAP_INDEX_PATH}`,
    '',
  ].join('\n');
}
