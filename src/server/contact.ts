import { contactSchema } from '@/server/schemas/contact';
import { errorResponse, guardPost, parseJson, validate, type GuardOptions } from '@/server/http';
import { verifyTurnstile, type TurnstileConfig } from '@/server/turnstile';

/** Turnstile `action` the contact widget is rendered with (tech.md §9.2). */
export const CONTACT_ACTION = 'contact';

export interface ContactOptions extends GuardOptions {
  turnstile: TurnstileConfig;
}

/**
 * POST /api/contact (tech.md §9.2). Transport guards (P1.CONT.05), JSON parsing and strict schema
 * validation (P1.CONT.06) and Turnstile siteverify (P1.CONT.07) are in place. Until the honeypot,
 * rate limit and delivery land (P1.CONT.08–11), a verified request gets a generic 501, so nothing
 * is ever accepted and silently dropped.
 */
export async function handleContact(request: Request, options: ContactOptions): Promise<Response> {
  const body = await guardPost(request, options);
  if (!body.ok) return body.response;
  const parsed = parseJson(body.text);
  if (!parsed.ok) return parsed.response;
  const input = validate(contactSchema, parsed.value);
  if (!input.ok) return input.response;

  // Step 9. Steps 7–8 (honeypot, minimum time, rate limit) slot in before this in P1.CONT.08, so
  // siteverify is never called for traffic that cheaper checks already drop.
  const captcha = await verifyTurnstile(
    {
      token: input.data.turnstileToken,
      action: CONTACT_ACTION,
      // Only Cloudflare's header; X-Forwarded-For is client-controlled (tech.md §9.1).
      remoteIp: request.headers.get('CF-Connecting-IP'),
    },
    options.turnstile,
  );
  if (!captcha.ok) {
    // The visitor can fix a bad token by retrying; an outage or a wrong secret they cannot.
    return captcha.reason === 'unavailable' || captcha.reason === 'misconfigured'
      ? errorResponse('internal_error', 503)
      : errorResponse('captcha_failed', 400);
  }

  return errorResponse('internal_error', 501);
}
