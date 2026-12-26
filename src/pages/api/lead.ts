import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

import { site } from '@/data/site';
import { isProduction } from '@/lib/deploy-env';
import { envString, MIN_SALT_LENGTH } from '@/server/env';
import { withErrorBoundary } from '@/server/errors';
import { MIN_TOKEN_SECRET_LENGTH } from '@/server/guide-token';
import { allowedOrigins } from '@/server/http';
import { handleLead, LEAD_ACTION } from '@/server/lead';
import { isRateLimiter } from '@/server/ratelimit';

export const prerender = false;

// `ALL` so every method reaches the shared guard, which answers 405 (or 204 for OPTIONS) itself.
export const ALL: APIRoute = ({ request, locals }) =>
  withErrorBoundary(LEAD_ACTION, () => {
    const origins = allowedOrigins(site.url, request.url, isProduction);
    return handleLead(request, {
      allowedOrigins: origins,
      turnstile: {
        secret: envString(env, 'TURNSTILE_SECRET'),
        hostnames: origins.map((origin) => new URL(origin).hostname),
        allowTestSecret: !isProduction,
      },
      rateLimit: {
        perMinute: isRateLimiter(env.RL_FORMS) ? env.RL_FORMS : undefined,
        // Off until Zijad creates the RL_DAILY namespaces (P1.CONT.14), like in contact.ts.
        daily: 'disabled',
        salt: envString(env, 'IP_HASH_SALT', MIN_SALT_LENGTH),
      },
      guide: {
        tokenSecret: envString(env, 'LEAD_TOKEN_SECRET', MIN_TOKEN_SECRET_LENGTH),
        // Binding the GUIDES bucket switches this endpoint on (P2.LEAD.05 in prd.md lists what has
        // to be ready first). Until then it answers 503 and sends nothing.
        available: typeof env.GUIDES === 'object' && env.GUIDES !== null,
      },
      email: {
        apiKey: envString(env, 'RESEND_API_KEY'),
        from: envString(env, 'MAIL_FROM'),
      },
      // A missing address only loses the notification (logged), never the visitor's guide.
      notifyTo: envString(env, 'CONTACT_TO'),
      waitUntil: locals.cfContext ? (promise) => locals.cfContext?.waitUntil(promise) : undefined,
    });
  });
