import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

import { site } from '@/data/site';
import { isProduction } from '@/lib/deploy-env';
import { envString, MIN_SALT_LENGTH } from '@/server/env';
import { withErrorBoundary } from '@/server/errors';
import { ESTIMATE_ENDPOINT, handleEstimate } from '@/server/estimate';
import { allowedOrigins } from '@/server/http';
import { isRateLimiter } from '@/server/ratelimit';

export const prerender = false;

// `ALL` so every method reaches the shared guard, which answers 405 (or 204 for OPTIONS) itself.
export const ALL: APIRoute = ({ request }) =>
  withErrorBoundary(ESTIMATE_ENDPOINT, () =>
    handleEstimate(request, {
      allowedOrigins: allowedOrigins(site.url, request.url, isProduction),
      rateLimit: {
        perMinute: isRateLimiter(env.RL_ESTIMATE) ? env.RL_ESTIMATE : undefined,
        salt: envString(env, 'IP_HASH_SALT', MIN_SALT_LENGTH),
      },
      pricing: envString(env, 'ESTIMATE_PRICING'),
    }),
  );
