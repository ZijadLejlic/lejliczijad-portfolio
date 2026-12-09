// Transactional email through the Resend REST API (tech.md §10, P1.CONT.11), with plain `fetch`
// and no SDK. Checked against resend.com/docs/api-reference/emails/send-email, /errors and
// /dashboard/emails/idempotency-keys on 2026-12-09.

import type { EmailContent } from '@/server/email/templates/contact-notify';

export const RESEND_URL = 'https://api.resend.com/emails';

/** Resend answers in well under a second; a stuck call must not hold the form. */
export const RESEND_TIMEOUT_MS = 8000;

/** One retry (tech.md §9.1 step 10), after a short pause. */
export const RESEND_ATTEMPTS = 2;
export const RESEND_RETRY_DELAY_MS = 500;

// Resend rejects requests without a User-Agent (403).
const USER_AGENT = 'lejliczijad-site/1.0';

// Statuses worth one more try: rate limit, server errors, and a concurrent request with the same
// idempotency key. Everything else (bad key, unverified domain, validation) fails the same way again.
const TRANSIENT_STATUS = new Set([409, 429, 500, 502, 503, 504]);
// 409 and 429 also carry permanent cases (changed body, daily or monthly quota).
const PERMANENT_NAMES = new Set([
  'invalid_idempotent_request',
  'daily_quota_exceeded',
  'monthly_quota_exceeded',
]);

export interface SendConfig {
  apiKey: string;
  /** `Name <address>` from the MAIL_FROM Worker var, never from the request. */
  from: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
  retryDelayMs?: number;
}

export interface OutgoingEmail extends EmailContent {
  /** Recipient from a Worker var (CONTACT_TO) or a validated address; never a raw input. */
  to: string;
}

export type SendFailure =
  | 'misconfigured' // no API key or sender
  | 'rejected' // Resend refused the email (key, domain, validation, quota)
  | 'unavailable'; // network error, timeout or a server error on both attempts

export type SendResult =
  | { ok: true; id: string }
  | {
      ok: false;
      reason: SendFailure;
      /** Last HTTP status, or `null` when no answer arrived. Safe to log. */
      status: number | null;
      /** Resend's error `name` (e.g. `validation_error`). Safe to log: it never holds input. */
      code: string | null;
    };

interface Attempt {
  status: number | null;
  code: string | null;
  id: string | null;
  transient: boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function attempt(
  doFetch: typeof fetch,
  init: RequestInit,
  timeoutMs: number,
): Promise<Attempt> {
  let response: Response;
  try {
    response = await doFetch(RESEND_URL, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    return { status: null, code: null, id: null, transient: true };
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // A body that is not JSON is treated like a missing one.
  }
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  if (response.ok) {
    const id = typeof record.id === 'string' ? record.id : null;
    // A 2xx without an id is not a confirmed send; retrying is safe thanks to the idempotency key.
    return { status: response.status, code: null, id, transient: id === null };
  }
  const code = typeof record.name === 'string' ? record.name.slice(0, 64) : null;
  const transient =
    TRANSIENT_STATUS.has(response.status) && !(code !== null && PERMANENT_NAMES.has(code));
  return { status: response.status, code, id: null, transient };
}

/**
 * Sends one email. Both attempts carry the same Idempotency-Key, so a retry after a lost answer
 * can never deliver the email twice. Fails closed: only a 2xx with an email id counts as sent.
 */
export async function sendEmail(email: OutgoingEmail, config: SendConfig): Promise<SendResult> {
  if (config.apiKey === '' || config.from === '' || email.to === '') {
    return { ok: false, reason: 'misconfigured', status: null, code: null };
  }

  const payload: Record<string, unknown> = {
    from: config.from,
    to: [email.to],
    subject: email.subject,
    html: email.html,
    text: email.text,
  };
  if (email.replyTo) payload.reply_to = email.replyTo;

  const init: RequestInit = {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': USER_AGENT,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify(payload),
  };

  const doFetch = config.fetch ?? fetch;
  const timeoutMs = config.timeoutMs ?? RESEND_TIMEOUT_MS;
  const retryDelayMs = config.retryDelayMs ?? RESEND_RETRY_DELAY_MS;

  let last: Attempt = { status: null, code: null, id: null, transient: true };
  for (let i = 0; i < RESEND_ATTEMPTS; i++) {
    if (i > 0) await sleep(retryDelayMs);
    last = await attempt(doFetch, init, timeoutMs);
    if (last.id !== null) return { ok: true, id: last.id };
    if (!last.transient) break;
  }
  return {
    ok: false,
    reason: last.transient ? 'unavailable' : 'rejected',
    status: last.status,
    code: last.code,
  };
}
