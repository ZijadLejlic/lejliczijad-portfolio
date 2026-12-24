import { safeReplyTo } from '@/server/email/escape';
import { sendEmail, type SendConfig } from '@/server/email/send';
import { contactAutoreply } from '@/server/email/templates/contact-autoreply';
import { contactNotify } from '@/server/email/templates/contact-notify';
import { CONTACT_TURNSTILE_ACTION, contactSchema } from '@/server/schemas/contact';
import {
  errorResponse,
  guardPost,
  json,
  parseJson,
  validate,
  type GuardOptions,
} from '@/server/http';
import { logEvent, type Logger } from '@/server/log';
import { checkRateLimit, type RateLimitConfig } from '@/server/ratelimit';
import { spamReason } from '@/server/spam';
import { verifyTurnstile, type TurnstileConfig } from '@/server/turnstile';

/** Turnstile `action` of the contact widget; also the endpoint name in logs and rate-limit keys. */
export const CONTACT_ACTION = CONTACT_TURNSTILE_ACTION;

export interface ContactOptions extends GuardOptions {
  turnstile: TurnstileConfig;
  rateLimit: Omit<RateLimitConfig, 'endpoint' | 'log'>;
  /** Resend config plus the inbox that receives contact messages (CONTACT_TO). */
  email: SendConfig & { to: string };
  log?: Logger;
  now?: () => Date;
  /**
   * Keeps the Worker alive for work that runs after the response (the visitor's confirmation), so
   * the form does not wait for a second email. Without it (dev, tests) that work is awaited.
   */
  waitUntil?: (promise: Promise<unknown>) => void;
}

/**
 * POST /api/contact (tech.md §9.2). Transport guards (P1.CONT.05), JSON parsing and strict schema
 * validation (P1.CONT.06), honeypot, minimum fill time and rate limits (P1.CONT.08) and Turnstile
 * siteverify (P1.CONT.07) run first; then the message goes to Zijad through Resend (P1.CONT.09,
 * P1.CONT.11). A failed send answers 502 "Please email me directly", never a fake success. Only
 * after that does the visitor get a fixed confirmation (P1.CONT.10); its failure is logged, not
 * shown, because the message itself already arrived and a retry would send it twice.
 */
export async function handleContact(request: Request, options: ContactOptions): Promise<Response> {
  const body = await guardPost(request, options);
  if (!body.ok) return body.response;
  const parsed = parseJson(body.text);
  if (!parsed.ok) return parsed.response;
  const input = validate(contactSchema, parsed.value);
  if (!input.ok) return input.response;

  const log = options.log ?? logEvent;
  // Only Cloudflare's header; X-Forwarded-For is client-controlled (tech.md §9.1).
  const ip = request.headers.get('CF-Connecting-IP');

  // Step 7: a bot gets the same answer as a person, so it cannot tell which check caught it.
  const spam = spamReason(input.data);
  if (spam) {
    log({ event: 'spam_dropped', endpoint: CONTACT_ACTION, reason: spam });
    return json({ ok: true });
  }

  // Step 8, before siteverify, so a flood never reaches Cloudflare's API on our secret.
  const limit = await checkRateLimit(ip, { ...options.rateLimit, endpoint: CONTACT_ACTION, log });
  if (!limit.ok) {
    if (limit.reason === 'misconfigured') {
      log({ event: 'misconfigured', endpoint: CONTACT_ACTION, step: 'rate_limit' });
      return errorResponse('internal_error', 503);
    }
    return errorResponse('rate_limited', 429, { 'Retry-After': String(limit.retryAfter) });
  }

  // Step 9.
  const captcha = await verifyTurnstile(
    {
      token: input.data.turnstileToken,
      action: CONTACT_ACTION,
      remoteIp: ip,
    },
    options.turnstile,
  );
  if (!captcha.ok) {
    if (captcha.reason === 'misconfigured') {
      log({ event: 'misconfigured', endpoint: CONTACT_ACTION, step: 'turnstile' });
    }
    // The visitor can fix a bad token by retrying; an outage or a wrong secret they cannot.
    return captcha.reason === 'unavailable' || captcha.reason === 'misconfigured'
      ? errorResponse('internal_error', 503)
      : errorResponse('captcha_failed', 400);
  }

  // Step 10. The visitor's address is only Reply-To; From and To come from Worker vars.
  const { to, ...sendConfig } = options.email;
  const content = contactNotify(input.data, { receivedAt: (options.now ?? (() => new Date()))() });
  const sent = await sendEmail({ ...content, to }, sendConfig);
  if (!sent.ok) {
    log({
      event: 'email_failed',
      endpoint: CONTACT_ACTION,
      template: 'contact-notify',
      reason: sent.reason,
      status: sent.status,
      code: sent.code,
    });
    return sent.reason === 'misconfigured'
      ? errorResponse('internal_error', 503)
      : errorResponse('delivery_failed', 502);
  }

  // The confirmation goes only to an address that passes the same check as Reply-To.
  const visitor = safeReplyTo(input.data.email);
  if (visitor) {
    const confirm = sendEmail({ ...contactAutoreply(), to: visitor }, sendConfig).then((result) => {
      if (result.ok) return;
      log({
        event: 'email_failed',
        endpoint: CONTACT_ACTION,
        template: 'contact-autoreply',
        reason: result.reason,
        status: result.status,
        code: result.code,
      });
    });
    if (options.waitUntil) options.waitUntil(confirm);
    else await confirm;
  }

  return json({ ok: true });
}
