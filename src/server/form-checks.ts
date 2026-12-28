// Protection steps 1–9 of tech.md §9.1 for a form endpoint, in their fixed order: transport guards,
// JSON, strict schema, honeypot and fill time, rate limit, Turnstile. The endpoint adds only step 10.

import type { z } from 'astro/zod';

import {
  errorResponse,
  guardPost,
  json,
  parseJson,
  validate,
  type GuardOptions,
} from '@/server/http';
import type { Logger } from '@/server/log';
import { checkRateLimit, type RateLimitConfig } from '@/server/ratelimit';
import { spamReason, type SpamFields } from '@/server/spam';
import { verifyTurnstile, type TurnstileConfig } from '@/server/turnstile';

export interface FormCheckOptions extends GuardOptions {
  /** Turnstile `action`; also the endpoint name in logs and rate-limit keys, unless one is given. */
  action: string;
  endpoint?: string;
  turnstile: TurnstileConfig;
  rateLimit: Omit<RateLimitConfig, 'endpoint' | 'log'>;
  log: Logger;
}

export type FormCheckResult<T> = { ok: true; data: T } | { ok: false; response: Response };

const stop = (response: Response) => ({ ok: false, response }) as const;

/** Returns the validated input, or the response that ends the request. */
export async function checkForm<T extends SpamFields & { turnstileToken: string }>(
  request: Request,
  schema: z.ZodObject & z.ZodType<T>,
  options: FormCheckOptions,
): Promise<FormCheckResult<T>> {
  const { action, endpoint = action, log } = options;
  const body = await guardPost(request, options);
  if (!body.ok) return body;
  const parsed = parseJson(body.text);
  if (!parsed.ok) return parsed;
  const input = validate(schema, parsed.value);
  if (!input.ok) return input;

  // Step 7: a bot gets the same answer as a person, so it cannot tell which check caught it.
  const spam = spamReason(input.data);
  if (spam) {
    log({ event: 'spam_dropped', endpoint, reason: spam });
    return stop(json({ ok: true }));
  }

  // Only Cloudflare's header; X-Forwarded-For is client-controlled (tech.md §9.1).
  const ip = request.headers.get('CF-Connecting-IP');

  // Step 8, before siteverify, so a flood never reaches Cloudflare's API on our secret.
  const limit = await checkRateLimit(ip, { ...options.rateLimit, endpoint, log });
  if (!limit.ok) {
    if (limit.reason === 'misconfigured') {
      log({ event: 'misconfigured', endpoint, step: 'rate_limit' });
      return stop(errorResponse('internal_error', 503));
    }
    return stop(errorResponse('rate_limited', 429, { 'Retry-After': String(limit.retryAfter) }));
  }

  // Step 9.
  const captcha = await verifyTurnstile(
    { token: input.data.turnstileToken, action, remoteIp: ip },
    options.turnstile,
  );
  if (!captcha.ok) {
    if (captcha.reason === 'misconfigured') {
      log({ event: 'misconfigured', endpoint, step: 'turnstile' });
    }
    // The visitor can fix a bad token by retrying; an outage or a wrong secret they cannot.
    return stop(
      captcha.reason === 'unavailable' || captcha.reason === 'misconfigured'
        ? errorResponse('internal_error', 503)
        : errorResponse('captcha_failed', 400),
    );
  }
  return { ok: true, data: input.data };
}
