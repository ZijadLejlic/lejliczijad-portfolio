import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

import { withErrorBoundary } from '@/server/errors';
import { handleMedia, isAssetFetcher, MEDIA_ENDPOINT } from '@/server/media';

export const prerender = false;

// `ALL` so every method reaches the handler, which answers 405 for anything but GET and HEAD.
export const ALL: APIRoute = ({ request, params }) =>
  withErrorBoundary(MEDIA_ENDPOINT, () => {
    const assets: unknown = env.ASSETS;
    if (!isAssetFetcher(assets)) throw new Error('ASSETS is not bound');
    return handleMedia(request, params.file ?? '', assets);
  });
