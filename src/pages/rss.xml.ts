// RSS feed with the full text of every published post (P2.BLOG.03, tech.md §12). Prerendered.
// Each MDX body is rendered to HTML with the Astro container.
import mdxServer from '@astrojs/mdx/server.js';
import type { APIRoute } from 'astro';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getCollection, render } from 'astro:content';

import { site } from '@/data/site';
import { BLOG_DESCRIPTION } from '@/layouts/blog';
import { isPublishedPost, postPath } from '@/layouts/post';
import { isProduction } from '@/lib/deploy-env';
import { buildRssXml, RSS_MIME, RSS_TITLE } from '@/lib/seo/rss';

export const GET: APIRoute = async () => {
  const posts = await getCollection('posts', ({ data }) => isPublishedPost(data, isProduction));
  // Imported directly (not via loadRenderers) so the renderer is bundled into the prerender worker.
  const container = await AstroContainer.create();
  container.addServerRenderer({ name: 'astro:jsx', renderer: mdxServer });

  const items = await Promise.all(
    posts.map(async (entry) => {
      const { Content } = await render(entry);
      // Plain elements, not the site's Link component: feed readers get clean <a>, no data-* or classes.
      const html = await container.renderToString(Content);
      return {
        title: entry.data.title,
        path: postPath(entry.id),
        description: entry.data.description,
        html,
        publishedAt: entry.data.publishedAt,
        tags: entry.data.tags,
      };
    }),
  );

  return new Response(
    buildRssXml({ siteUrl: site.url, title: RSS_TITLE, description: BLOG_DESCRIPTION, items }),
    { headers: { 'Content-Type': RSS_MIME } },
  );
};
