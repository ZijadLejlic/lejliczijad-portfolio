import { estimate } from '@/lib/estimate';
import { safeReplyTo } from '@/server/email/escape';
import { sendEmail, type SendConfig, type SendResult } from '@/server/email/send';
import { estimateClient } from '@/server/email/templates/estimate-client';
import { estimateNotify } from '@/server/email/templates/estimate-notify';
import { checkForm, type FormCheckOptions } from '@/server/form-checks';
import { errorResponse, json } from '@/server/http';
import { logEvent, type Logger } from '@/server/log';
import { parsePricingConfig } from '@/server/schemas/estimate';
import { ESTIMATE_TURNSTILE_ACTION, estimateEmailSchema } from '@/server/schemas/estimate-email';

/** Name in logs and rate-limit keys; `estimate` is the endpoint that only calculates. */
export const ESTIMATE_EMAIL_ENDPOINT = 'estimate-email';

export interface EstimateEmailOptions extends Omit<
  FormCheckOptions,
  'action' | 'endpoint' | 'log'
> {
  /** `ESTIMATE_PRICING` secret, as the raw JSON text. */
  pricing: string;
  email: SendConfig;
  /** `CONTACT_TO`: where the notification goes. */
  notifyTo: string;
  /** Lets the notification finish after the response. Without it the handler waits for it. */
  waitUntil?: (promise: Promise<unknown>) => void;
  log?: Logger;
  now?: () => Date;
}

/**
 * POST /api/estimate/email (tech.md §9.3, P2.EST.10). After the shared form checks, computes the
 * estimate again from the answers, emails it to the visitor and then tells Zijad. The browser never
 * sends a price, so nobody can have a made-up offer emailed from this domain.
 */
export async function handleEstimateEmail(
  request: Request,
  options: EstimateEmailOptions,
): Promise<Response> {
  const log = options.log ?? logEvent;
  const checked = await checkForm(request, estimateEmailSchema, {
    ...options,
    action: ESTIMATE_TURNSTILE_ACTION,
    endpoint: ESTIMATE_EMAIL_ENDPOINT,
    log,
  });
  if (!checked.ok) return checked.response;
  const { data } = checked;

  const pricing = parsePricingConfig(options.pricing);
  if (!pricing) {
    log({ event: 'misconfigured', endpoint: ESTIMATE_EMAIL_ENDPOINT, step: 'pricing' });
    return errorResponse('internal_error', 503);
  }

  // Same last check as for a Reply-To header: one plain address, never a list.
  const to = safeReplyTo(data.email);
  if (!to) {
    return errorResponse('validation_failed', 422, {}, { email: 'Enter a valid email address.' });
  }

  const logFailure = (template: string, result: SendResult): void => {
    if (result.ok) return;
    const { reason, status, code } = result;
    log({
      event: 'email_failed',
      endpoint: ESTIMATE_EMAIL_ENDPOINT,
      template,
      reason,
      status,
      code,
    });
  };

  const receivedAt = (options.now ?? (() => new Date()))();
  const result = estimate(data.answers, pricing);
  const sent = await sendEmail({ ...estimateClient(data.answers, result), to }, options.email);
  if (!sent.ok) {
    logFailure('estimate-client', sent);
    return sent.reason === 'misconfigured'
      ? errorResponse('internal_error', 503)
      : errorResponse('delivery_failed', 502);
  }

  // The visitor already has the estimate, so a failed notification is logged and changes nothing.
  const notify = sendEmail(
    { ...estimateNotify(data, result, { receivedAt }), to: options.notifyTo },
    options.email,
  ).then((notified) => logFailure('estimate-notify', notified));
  if (options.waitUntil) options.waitUntil(notify);
  else await notify;

  return json({ ok: true });
}
