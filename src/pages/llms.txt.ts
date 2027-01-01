import type { APIRoute } from 'astro';

import { HAS_POSTS } from '@/components/layout/built-links';
import { site } from '@/data/site';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';

// Which pages exist is decided at build time, so the file never links to a page that is not there yet.
const routeFiles = Object.keys(import.meta.glob('/src/pages/**/*.astro')).filter(
  (file) => HAS_POSTS || !file.startsWith('/src/pages/blog/'),
);

export const GET: APIRoute = () =>
  new Response(buildLlmsTxt({ site, routeFiles }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
