import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

import { envString, MIN_SALT_LENGTH } from '@/server/env';
import { withErrorBoundary } from '@/server/errors';
import {
  GUIDE_DOWNLOAD_ENDPOINT,
  handleGuideDownload,
  isGuideBucket,
} from '@/server/guide-download';
import { MIN_TOKEN_SECRET_LENGTH } from '@/server/guide-token';
import { isRateLimiter } from '@/server/ratelimit';

export const prerender = false;

// `ALL` so every method reaches the handler, which answers 405 for anything but GET and HEAD.
export const ALL: APIRoute = async ({ request }) => {
  const response = await withErrorBoundary(GUIDE_DOWNLOAD_ENDPOINT, () =>
    handleGuideDownload(request, {
      rateLimit: {
        perMinute: isRateLimiter(env.RL_DOWNLOAD) ? env.RL_DOWNLOAD : undefined,
        salt: envString(env, 'IP_HASH_SALT', MIN_SALT_LENGTH),
      },
      tokenSecret: envString(env, 'LEAD_TOKEN_SECRET', MIN_TOKEN_SECRET_LENGTH),
      bucket: isGuideBucket(env.GUIDES) ? env.GUIDES : undefined,
    }),
  );
  // The URL holds the token, so no request made from this response may carry it as a Referer.
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
};
