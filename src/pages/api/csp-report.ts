import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

import { CSP_REPORT_ENDPOINT, handleCspReport } from '@/server/csp-report';
import { withErrorBoundary } from '@/server/errors';
import { isRateLimiter } from '@/server/ratelimit';

// Rendered by the Worker on every request, unlike the rest of the site (tech.md §4).
export const prerender = false;

// `ALL` so every method reaches the handler, which answers 405 (or 204 for OPTIONS) itself.
export const ALL: APIRoute = ({ request }) =>
  withErrorBoundary(CSP_REPORT_ENDPOINT, () =>
    handleCspReport(request, {
      rateLimit: {
        // Own binding (30 / 60 s), so a report flood never eats into the contact form's budget.
        perMinute: isRateLimiter(env.RL_CSP) ? env.RL_CSP : undefined,
        // Read from the Worker env, not `astro:env/server`: getSecret() validates every required
        // secret at once, so a missing Turnstile or Resend secret would turn this route into a 500.
        // A missing salt (or binding) answers 503 and nothing is logged.
        salt: typeof env.IP_HASH_SALT === 'string' ? env.IP_HASH_SALT : '',
      },
    }),
  );
