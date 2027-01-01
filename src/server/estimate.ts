// POST /api/estimate (tech.md §9.3, P2.EST.09): turns the visitor's answers into the price and week
// range. It takes no personal data, sends nothing and stores nothing, so it has the transport
// guards, the strict schema and a rate limit, but no Turnstile or honeypot (Zijad, 2026-12-28).
// Emailing the estimate is a separate endpoint with the full form protection (P2.EST.10).

import { estimate } from '@/lib/estimate';
import { errorResponse, guardPost, json, parseJson } from '@/server/http';
import { logEvent, type Logger } from '@/server/log';
import { checkRateLimit, type RateLimiter } from '@/server/ratelimit';
import { estimateInputSchema, parsePricingConfig } from '@/server/schemas/estimate';

/** Endpoint name in logs and rate-limit keys. */
export const ESTIMATE_ENDPOINT = 'estimate';

/** Every answer together is well under 1 KB, so the 16 KB of the text forms is not needed. */
export const ESTIMATE_MAX_BODY_BYTES = 2 * 1024;

export interface EstimateOptions {
  allowedOrigins: readonly string[];
  rateLimit: {
    /** `RL_ESTIMATE` binding (10 requests / 60 s per hashed IP). */
    perMinute: RateLimiter | undefined;
    /** `IP_HASH_SALT` secret. */
    salt: string;
  };
  /** `ESTIMATE_PRICING` secret, as the raw JSON text. */
  pricing: string;
  log?: Logger;
}

/**
 * The answer holds only the rounded range. The price list, the hours and the reason a request was
 * refused never leave the server: the hourly rate must not be readable (ADR-025).
 */
export async function handleEstimate(
  request: Request,
  options: EstimateOptions,
): Promise<Response> {
  const log = options.log ?? logEvent;
  const body = await guardPost(request, {
    allowedOrigins: options.allowedOrigins,
    maxBytes: ESTIMATE_MAX_BODY_BYTES,
  });
  if (!body.ok) return body.response;
  const parsed = parseJson(body.text);
  if (!parsed.ok) return parsed.response;
  // Strict: a body that also carries a price or a rate is refused, never partly used.
  const input = estimateInputSchema.safeParse(parsed.value);
  if (!input.success) return errorResponse('validation_failed', 422);

  const limit = await checkRateLimit(request.headers.get('CF-Connecting-IP'), {
    endpoint: ESTIMATE_ENDPOINT,
    perMinute: options.rateLimit.perMinute,
    // The daily counter is shared by the forms that send email. Trying out the calculator must not
    // stop the same visitor from using the contact form.
    daily: 'disabled',
    salt: options.rateLimit.salt,
    log,
  });
  if (!limit.ok) {
    if (limit.reason !== 'misconfigured') {
      return errorResponse('rate_limited', 429, { 'Retry-After': String(limit.retryAfter) });
    }
    log({ event: 'misconfigured', endpoint: ESTIMATE_ENDPOINT, step: 'rate_limit' });
    return errorResponse('internal_error', 503);
  }

  const pricing = parsePricingConfig(options.pricing);
  if (!pricing) {
    log({ event: 'misconfigured', endpoint: ESTIMATE_ENDPOINT, step: 'pricing' });
    return errorResponse('internal_error', 503);
  }
  return json({ ok: true, estimate: estimate(input.data, pricing) });
}
