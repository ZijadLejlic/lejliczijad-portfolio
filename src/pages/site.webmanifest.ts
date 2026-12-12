import type { APIRoute } from 'astro';

import { buildManifest } from '@/lib/seo/icons';

// Prerendered at build from the same values as the <head> tags (src/lib/seo/icons.ts).
export const GET: APIRoute = () =>
  new Response(JSON.stringify(buildManifest(), null, 2) + '\n', {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
  });
