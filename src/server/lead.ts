import { safeReplyTo } from '@/server/email/escape';
import { sendEmail, type SendConfig } from '@/server/email/send';
import { leadGuide } from '@/server/email/templates/lead-guide';
import { leadNotify } from '@/server/email/templates/lead-notify';
import { checkForm, type FormCheckOptions } from '@/server/form-checks';
import { createGuideToken, guideDownloadUrl, MIN_TOKEN_SECRET_LENGTH } from '@/server/guide-token';
import { errorResponse, json } from '@/server/http';
import { logEvent, type Logger } from '@/server/log';
import { LEAD_TURNSTILE_ACTION, leadSchema } from '@/server/schemas/lead';

/** Turnstile `action` of the guide form; also the endpoint name in logs and rate-limit keys. */
export const LEAD_ACTION = LEAD_TURNSTILE_ACTION;

export interface LeadOptions extends Omit<FormCheckOptions, 'action' | 'log'> {
  guide: {
    /** `LEAD_TOKEN_SECRET`. */
    tokenSecret: string;
    /** Whether the private bucket with the PDF is bound, i.e. whether a link could work at all. */
    available: boolean;
  };
  email: SendConfig;
  /** `CONTACT_TO`: where the notification about a new lead goes. */
  notifyTo: string;
  /** Lets the notification finish after the response. Without it the handler waits for it. */
  waitUntil?: (promise: Promise<unknown>) => void;
  log?: Logger;
  now?: () => Date;
}

/**
 * POST /api/lead (tech.md §9.4, P2.LEAD.04). After the shared form checks, emails the visitor a
 * signed link to the guide that expires in 7 days, then tells Zijad (P2.LEAD.06). The link never appears in the response or the
 * logs: only someone who can read that inbox gets the PDF.
 */
export async function handleLead(request: Request, options: LeadOptions): Promise<Response> {
  const log = options.log ?? logEvent;
  const checked = await checkForm(request, leadSchema, { ...options, action: LEAD_ACTION, log });
  if (!checked.ok) return checked.response;

  // Fails closed: better an honest error than an email with a link that cannot work.
  const { tokenSecret, available } = options.guide;
  if (!available || tokenSecret.length < MIN_TOKEN_SECRET_LENGTH) {
    log({ event: 'misconfigured', endpoint: LEAD_ACTION, step: 'guide_link' });
    return errorResponse('internal_error', 503);
  }

  // Same last check as for a Reply-To header: one plain address, never a list.
  const to = safeReplyTo(checked.data.email);
  if (!to) {
    return errorResponse('validation_failed', 422, {}, { email: 'Enter a valid email address.' });
  }

  const now = (options.now ?? (() => new Date()))();
  const token = await createGuideToken(to, tokenSecret, now);
  const sent = await sendEmail({ ...leadGuide(guideDownloadUrl(token)), to }, options.email);
  if (!sent.ok) {
    log({
      event: 'email_failed',
      endpoint: LEAD_ACTION,
      template: 'lead-guide',
      reason: sent.reason,
      status: sent.status,
      code: sent.code,
    });
    return sent.reason === 'misconfigured'
      ? errorResponse('internal_error', 503)
      : errorResponse('delivery_failed', 502);
  }

  // The visitor already has the link, so a failed notification is logged and changes nothing.
  const notify = sendEmail(
    { ...leadNotify(checked.data, { receivedAt: now }), to: options.notifyTo },
    options.email,
  ).then((result) => {
    if (result.ok) return;
    log({
      event: 'email_failed',
      endpoint: LEAD_ACTION,
      template: 'lead-notify',
      reason: result.reason,
      status: result.status,
      code: result.code,
    });
  });
  if (options.waitUntil) options.waitUntil(notify);
  else await notify;

  return json({ ok: true });
}
