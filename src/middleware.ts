import { defineMiddleware } from 'astro:middleware';

import { withSecurityHeaders } from '@/server/security-headers';

// Prerendered pages are static assets with headers from public/_headers; adding the strict API CSP
// to them here would also break every page in `astro dev`. Only on-demand responses (the Worker,
// /api/* and /media/*) get the headers from this middleware (tech.md §13.2).
export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  return context.isPrerendered ? response : withSecurityHeaders(response);
});
