import type { APIRoute } from 'astro';

import { site } from '@/data/site';
import { isProduction } from '@/lib/deploy-env';
import { buildRobotsTxt } from '@/lib/seo/robots';

// Prerendered at build, so the deploy environment decides the content (tech.md §4).
export const GET: APIRoute = () =>
  new Response(buildRobotsTxt({ production: isProduction, siteUrl: site.url }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
