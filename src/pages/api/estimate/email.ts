import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

import { site } from '@/data/site';
import { isProduction } from '@/lib/deploy-env';
import { envString, MIN_SALT_LENGTH } from '@/server/env';
import { withErrorBoundary } from '@/server/errors';
import { ESTIMATE_EMAIL_ENDPOINT, handleEstimateEmail } from '@/server/estimate-email';
import { allowedOrigins } from '@/server/http';
import { isCounterStore, isRateLimiter } from '@/server/ratelimit';

export const prerender = false;

// `ALL` so every method reaches the shared guard, which answers 405 (or 204 for OPTIONS) itself.
export const ALL: APIRoute = ({ request, locals }) =>
  withErrorBoundary(ESTIMATE_EMAIL_ENDPOINT, () => {
    const origins = allowedOrigins(site.url, request.url, isProduction);
    return handleEstimateEmail(request, {
      allowedOrigins: origins,
      turnstile: {
        secret: envString(env, 'TURNSTILE_SECRET'),
        hostnames: origins.map((origin) => new URL(origin).hostname),
        allowTestSecret: !isProduction,
      },
      // RL_FORMS, not RL_ESTIMATE: this one sends email, so it has the limits of the other forms.
      rateLimit: {
        perMinute: isRateLimiter(env.RL_FORMS) ? env.RL_FORMS : undefined,
        daily: isCounterStore(env.RL_DAILY) ? env.RL_DAILY : undefined,
        salt: envString(env, 'IP_HASH_SALT', MIN_SALT_LENGTH),
      },
      pricing: envString(env, 'ESTIMATE_PRICING'),
      email: {
        apiKey: envString(env, 'RESEND_API_KEY'),
        from: envString(env, 'MAIL_FROM'),
      },
      // A missing address only loses the notification (logged), never the visitor's estimate.
      notifyTo: envString(env, 'CONTACT_TO'),
      waitUntil: locals.cfContext ? (promise) => locals.cfContext?.waitUntil(promise) : undefined,
    });
  });
