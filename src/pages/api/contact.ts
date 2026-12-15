import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { env } from 'cloudflare:workers';

import { site } from '@/data/site';
import { isProduction } from '@/lib/deploy-env';
import { CONTACT_ACTION, handleContact } from '@/server/contact';
import { withErrorBoundary } from '@/server/errors';
import { allowedOrigins } from '@/server/http';
import { isRateLimiter } from '@/server/ratelimit';

// Rendered by the Worker on every request, unlike the rest of the site (tech.md §4).
export const prerender = false;

// `ALL` so every method reaches the shared guard, which answers 405 (or 204 for OPTIONS) itself.
export const ALL: APIRoute = ({ request, locals }) =>
  withErrorBoundary(CONTACT_ACTION, () => {
    const origins = allowedOrigins(site.url, request.url, isProduction);
    return handleContact(request, {
      allowedOrigins: origins,
      turnstile: {
        // getSecret reads the runtime env without throwing; a missing secret fails closed inside
        // verifyTurnstile ('misconfigured') instead of crashing the route.
        secret: getSecret('TURNSTILE_SECRET') ?? '',
        hostnames: origins.map((origin) => new URL(origin).hostname),
        allowTestSecret: !isProduction,
      },
      // Bindings from wrangler.jsonc (production and preview each have their own). A missing one is
      // a deploy mistake and answers 503 instead of letting traffic through unlimited.
      rateLimit: {
        perMinute: isRateLimiter(env.RL_FORMS) ? env.RL_FORMS : undefined,
        // The daily KV counter is ready but off until Zijad creates the RL_DAILY namespaces
        // (P1.CONT.14); then this becomes `isCounterStore(env.RL_DAILY) ? env.RL_DAILY : undefined`.
        daily: 'disabled',
        salt: getSecret('IP_HASH_SALT') ?? '',
      },
      // A missing key or address answers 503 ('misconfigured') instead of crashing the route.
      email: {
        apiKey: getSecret('RESEND_API_KEY') ?? '',
        from: getSecret('MAIL_FROM') ?? '',
        to: getSecret('CONTACT_TO') ?? '',
      },
      // The visitor's confirmation is sent after the response (P1.CONT.10).
      waitUntil: locals.cfContext ? (promise) => locals.cfContext?.waitUntil(promise) : undefined,
    });
  });
