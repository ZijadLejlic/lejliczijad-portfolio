// Cloudflare Turnstile server-side validation (tech.md §9.1 step 9, P1.CONT.07).
// Checked against developers.cloudflare.com/turnstile/get-started/server-side-validation/ and
// /turnstile/troubleshooting/testing/ on 2026-12-08.

export const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Siteverify answers in well under a second; a stuck call must not hold the form (docs: "Set reasonable timeouts"). */
export const SITEVERIFY_TIMEOUT_MS = 5000;

/** Only `internal-error` (and network failure) is transient; a bad or used token never is. */
export const SITEVERIFY_ATTEMPTS = 2;

// Cloudflare's published test secrets (always pass, always fail, always "duplicate"). A successful
// test validation reports hostname `example.com` and no action, so hostname and action can only be
// checked with the real secret.
const TEST_SECRET = /^[123]x0{31}AA$/;

export function isTestSecret(secret: string): boolean {
  return TEST_SECRET.test(secret);
}

export interface TurnstileConfig {
  secret: string;
  /** Hostnames a token may have been issued on (the form's own origins). */
  hostnames: readonly string[];
  /**
   * Outside production a test secret is accepted and the hostname and action checks are skipped,
   * because test validations never carry them. In production a test secret is a misconfiguration.
   */
  allowTestSecret: boolean;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface VerifyInput {
  token: string;
  action: string;
  /** Visitor IP from `CF-Connecting-IP` only (tech.md §9.1); `null` when absent. */
  remoteIp: string | null;
  /** One key per submission, reused on the retry so Cloudflare can tell it from a replay. */
  idempotencyKey?: string;
}

export type VerifyFailure =
  | 'rejected' // Cloudflare said no (invalid, expired or duplicate token)
  | 'hostname' // token issued on another site
  | 'action' // token issued for another form
  | 'unavailable' // siteverify unreachable, timed out or answered garbage
  | 'misconfigured'; // missing secret, or a test secret in production

export type VerifyResult = { ok: true } | { ok: false; reason: VerifyFailure };

interface SiteverifyResponse {
  success?: unknown;
  hostname?: unknown;
  action?: unknown;
  'error-codes'?: unknown;
}

function errorCodes(body: SiteverifyResponse): string[] {
  const codes = body['error-codes'];
  return Array.isArray(codes) ? codes.filter((c): c is string => typeof c === 'string') : [];
}

async function callSiteverify(
  doFetch: typeof fetch,
  form: URLSearchParams,
  timeoutMs: number,
): Promise<SiteverifyResponse | null> {
  try {
    const response = await doFetch(SITEVERIFY_URL, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    return typeof body === 'object' && body !== null ? (body as SiteverifyResponse) : null;
  } catch {
    return null;
  }
}

/**
 * Validates a Turnstile token with siteverify and checks that it was issued on one of our hostnames
 * for the expected action. Fails closed: anything other than a clear, matching success is a failure.
 */
export async function verifyTurnstile(
  input: VerifyInput,
  config: TurnstileConfig,
): Promise<VerifyResult> {
  const testSecret = isTestSecret(config.secret);
  if (config.secret === '' || (testSecret && !config.allowTestSecret)) {
    return { ok: false, reason: 'misconfigured' };
  }

  const form = new URLSearchParams({ secret: config.secret, response: input.token });
  if (input.remoteIp) form.set('remoteip', input.remoteIp);
  form.set('idempotency_key', input.idempotencyKey ?? crypto.randomUUID());

  const doFetch = config.fetch ?? fetch;
  const timeoutMs = config.timeoutMs ?? SITEVERIFY_TIMEOUT_MS;
  let body: SiteverifyResponse | null = null;
  for (let attempt = 0; attempt < SITEVERIFY_ATTEMPTS; attempt++) {
    body = await callSiteverify(doFetch, form, timeoutMs);
    if (body !== null && !errorCodes(body).includes('internal-error')) break;
  }

  if (body === null) return { ok: false, reason: 'unavailable' };
  if (body.success !== true) {
    // Secret problems are ours, not the visitor's.
    const codes = errorCodes(body);
    if (codes.includes('missing-input-secret') || codes.includes('invalid-input-secret')) {
      return { ok: false, reason: 'misconfigured' };
    }
    return { ok: false, reason: codes.includes('internal-error') ? 'unavailable' : 'rejected' };
  }
  if (testSecret) return { ok: true };
  if (typeof body.hostname !== 'string' || !config.hostnames.includes(body.hostname)) {
    return { ok: false, reason: 'hostname' };
  }
  if (body.action !== input.action) return { ok: false, reason: 'action' };
  return { ok: true };
}
