// The blog stays out of the footer, the sitemap, llms.txt and search results until it has a
// published article (P5.UP.14), and comes back by itself with the first one. Imported by
// astro.config.ts through sitemap.ts, so it uses no `@/` aliases and no Astro runtime modules.

const DRAFT_LINE = /^draft:\s*true\s*$/m;

/** `sources` are the raw `index.mdx` files of the posts collection. */
export function hasPublishedPost(sources: readonly string[]): boolean {
  return sources.some((source) => !DRAFT_LINE.test(source));
}
