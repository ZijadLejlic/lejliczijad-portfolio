import type { APIRoute } from 'astro';

import { site } from '@/data/site';
import { isProduction } from '@/lib/deploy-env';
import { handleContact } from '@/server/contact';
import { allowedOrigins } from '@/server/http';

// Rendered by the Worker on every request, unlike the rest of the site (tech.md §4).
export const prerender = false;

// `ALL` so every method reaches the shared guard, which answers 405 (or 204 for OPTIONS) itself.
export const ALL: APIRoute = ({ request }) =>
  handleContact(request, { allowedOrigins: allowedOrigins(site.url, request.url, isProduction) });
