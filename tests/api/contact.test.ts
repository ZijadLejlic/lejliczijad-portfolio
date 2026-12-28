import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { handleContact, type ContactOptions } from '@/server/contact';
import {
  allowedOrigins,
  guardContentLength,
  guardContentType,
  guardOrigin,
  MAX_BODY_BYTES,
  readBody,
} from '@/server/http';
import type { LogEvent } from '@/server/log';
import {
  isCounterStore,
  isRateLimiter,
  type CounterStore,
  type RateLimiter,
} from '@/server/ratelimit';

// Transport guards of POST /api/contact (tech.md §9.1 steps 1–4, P1.CONT.05), run inside workerd.
const SITE = 'https://lejliczijad.com';
const URL_ = `${SITE}/api/contact`;
const REAL_SECRET = '0x4AAAAAAAtestRealLookingSecret';

// Siteverify stub: answers with `body` and records every call, so no test touches the network.
function siteverify(body: unknown, status = 200) {
  const calls: URLSearchParams[] = [];
  const stub: typeof fetch = (_url, init) => {
    calls.push(new URLSearchParams(String(init?.body)));
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  };
  return { stub, calls };
}

// Resend stub: records every call and answers with the given statuses in turn (last one repeats).
function resend(...answers: Array<{ status: number; body: unknown }>) {
  const calls: Array<{ headers: Headers; body: Record<string, unknown> }> = [];
  const stub: typeof fetch = (_url, init) => {
    calls.push({
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    const answer = answers[Math.min(calls.length - 1, answers.length - 1)] ?? {
      status: 200,
      body: { id: 'email-1' },
    };
    return Promise.resolve(new Response(JSON.stringify(answer.body), { status: answer.status }));
  };
  return { stub, calls };
}

const SENT = { status: 200, body: { id: 'email-1' } };
const RESEND_DOWN = { status: 503, body: { name: 'service_unavailable', message: 'down' } };

const PASS = { success: true, hostname: 'lejliczijad.com', action: 'contact', 'error-codes': [] };

const SALT = 's'.repeat(32);

// Permissive limits for tests about other steps; the rate-limit tests below use real bindings.
const NO_LIMIT: ContactOptions['rateLimit'] = {
  perMinute: { limit: () => Promise.resolve({ success: true }) },
  daily: { get: () => Promise.resolve(null), put: () => Promise.resolve() },
  salt: SALT,
};

function optionsWith(
  fetchStub: typeof fetch,
  secret = REAL_SECRET,
  rateLimit = NO_LIMIT,
  resendStub: typeof fetch = resend(SENT).stub,
): ContactOptions {
  return {
    allowedOrigins: [SITE],
    turnstile: { secret, hostnames: ['lejliczijad.com'], allowTestSecret: false, fetch: fetchStub },
    rateLimit,
    email: {
      apiKey: 're_test_key',
      from: 'Zijad Lejlić <support@lejliczijad.com>',
      to: 'support@lejliczijad.com',
      fetch: resendStub,
      retryDelayMs: 0,
    },
    log: () => undefined,
  };
}

const OPTIONS = optionsWith(siteverify(PASS).stub);

const VALID = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  projectType: 'web-app',
  budget: '10-25k',
  message: 'I need a booking system for our clinic.',
  consent: true,
  website: '',
  elapsedMs: 12_000,
  turnstileToken: 'XXXX.DUMMY.TOKEN',
};

function request(init: RequestInit & { headers?: Record<string, string> } = {}): Request {
  return new Request(URL_, {
    method: 'POST',
    body: '{}',
    ...init,
    headers: { 'Content-Type': 'application/json', Origin: SITE, ...init.headers },
  });
}

async function errorCode(response: Response): Promise<string> {
  const body: { ok: boolean; error?: { code: string } } = await response.json();
  expect(body.ok).toBe(false);
  return body.error?.code ?? '';
}

// A body stream with no Content-Length, like a chunked upload.
function streamOf(size: number, chunk = 1024): ReadableStream<Uint8Array> {
  let sent = 0;
  return new ReadableStream({
    pull(controller) {
      if (sent >= size) return controller.close();
      const n = Math.min(chunk, size - sent);
      controller.enqueue(new Uint8Array(n).fill(0x20));
      sent += n;
    },
  });
}

describe('POST /api/contact: method (405)', () => {
  it.each(['GET', 'PUT', 'PATCH', 'DELETE'])('refuses %s with 405 and Allow', async (method) => {
    const response = await handleContact(
      request({ method, body: method === 'GET' ? null : '{}' }),
      OPTIONS,
    );
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('POST, OPTIONS');
    expect(await errorCode(response)).toBe('method_not_allowed');
  });

  it('answers OPTIONS with an empty 204 and no CORS headers', async () => {
    const response = await handleContact(request({ method: 'OPTIONS', body: null }), OPTIONS);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    for (const [name] of response.headers) expect(name).not.toMatch(/^access-control-/i);
  });
});

describe('POST /api/contact: content type (415)', () => {
  it.each([
    ['missing', undefined],
    ['text/plain', 'text/plain'],
    ['form', 'application/x-www-form-urlencoded'],
    ['multipart', 'multipart/form-data; boundary=x'],
    ['json with another charset', 'application/json; charset=iso-8859-1'],
    ['json look-alike', 'application/json-patch+json'],
  ])('refuses %s', async (_label, type) => {
    const req = new Request(URL_, {
      method: 'POST',
      body: '{}',
      headers: { Origin: SITE, ...(type ? { 'Content-Type': type } : {}) },
    });
    // A string body makes the runtime add text/plain; drop it to test a truly missing header.
    if (!type) req.headers.delete('Content-Type');
    const response = await handleContact(req, OPTIONS);
    expect(response.status).toBe(415);
    expect(await errorCode(response)).toBe('unsupported_media_type');
  });

  it.each(['application/json', 'Application/JSON', 'application/json; charset=utf-8'])(
    'accepts %s',
    (type) => {
      expect(guardContentType(request({ headers: { 'Content-Type': type } }))).toBeNull();
    },
  );
});

describe('POST /api/contact: origin (403)', () => {
  it.each([
    ['missing', undefined],
    ['null', 'null'],
    ['another site', 'https://evil.example'],
    ['look-alike suffix', 'https://lejliczijad.com.evil.com'],
    ['plain http', 'http://lejliczijad.com'],
    ['www subdomain', 'https://www.lejliczijad.com'],
    ['trailing slash', 'https://lejliczijad.com/'],
  ])('refuses %s', async (_label, origin) => {
    const req = request();
    if (origin === undefined) req.headers.delete('Origin');
    else req.headers.set('Origin', origin);
    const response = await handleContact(req, OPTIONS);
    expect(response.status).toBe(403);
    expect(await errorCode(response)).toBe('forbidden');
  });

  it('accepts the exact site origin', () => {
    expect(guardOrigin(request(), [SITE])).toBeNull();
  });
});

describe('allowedOrigins', () => {
  const preview = 'https://pr-42-lejliczijad.lejliczijad-79f.workers.dev';

  it('allows only the site in production, even on workers.dev', () => {
    expect(allowedOrigins(SITE, `${preview}/api/contact`, true)).toStrictEqual([SITE]);
  });

  it('also allows the own origin outside production', () => {
    expect(allowedOrigins(SITE, `${preview}/api/contact`, false)).toStrictEqual([SITE, preview]);
    expect(allowedOrigins(SITE, 'http://localhost:4321/api/contact', false)).toStrictEqual([
      SITE,
      'http://localhost:4321',
    ]);
  });

  it('does not list the site twice', () => {
    expect(allowedOrigins(SITE, URL_, false)).toStrictEqual([SITE]);
  });
});

describe('POST /api/contact: body size (413)', () => {
  it('refuses a declared Content-Length over 16 KB before reading', async () => {
    const req = request({ headers: { 'Content-Length': String(MAX_BODY_BYTES + 1) } });
    expect(guardContentLength(req)?.status).toBe(413);
  });

  it('refuses a real body over 16 KB', async () => {
    const response = await handleContact(
      request({ body: ' '.repeat(MAX_BODY_BYTES + 1) }),
      OPTIONS,
    );
    expect(response.status).toBe(413);
    expect(await errorCode(response)).toBe('payload_too_large');
  });

  it('refuses a streamed body over 16 KB without a Content-Length', async () => {
    const req = new Request(URL_, {
      method: 'POST',
      body: streamOf(MAX_BODY_BYTES * 4),
      headers: { 'Content-Type': 'application/json', Origin: SITE },
    });
    expect(req.headers.get('Content-Length')).toBeNull();
    const response = await handleContact(req, OPTIONS);
    expect(response.status).toBe(413);
  });

  it('accepts a body of exactly 16 KB', async () => {
    const result = await readBody(request({ body: ' '.repeat(MAX_BODY_BYTES) }));
    expect(result.ok).toBe(true);
  });

  it('treats bytes that are not UTF-8 as unreadable (400)', async () => {
    const result = await readBody(request({ body: new Uint8Array([0x7b, 0xff, 0x7d]) }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(400);
  });
});

describe('POST /api/contact: guard order and response shape', () => {
  it('checks the method before content type and origin', async () => {
    const req = new Request(URL_, { method: 'PUT', body: 'x', headers: { Origin: 'null' } });
    expect((await handleContact(req, OPTIONS)).status).toBe(405);
  });

  it('checks content type before origin', async () => {
    const req = request({ headers: { 'Content-Type': 'text/plain', Origin: 'null' } });
    expect((await handleContact(req, OPTIONS)).status).toBe(415);
  });

  it('checks origin before size', async () => {
    const req = request({
      body: ' '.repeat(MAX_BODY_BYTES + 1),
      headers: { Origin: 'https://evil.example' },
    });
    expect((await handleContact(req, OPTIONS)).status).toBe(403);
  });

  it('sends errors as uncached JSON without echoing input', async () => {
    const response = await handleContact(
      request({ headers: { Origin: 'https://<script>.example' } }),
      OPTIONS,
    );
    expect(response.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await response.text()).not.toContain('script');
  });

  it('answers a delivered message with 200 { ok: true }', async () => {
    const response = await handleContact(request({ body: JSON.stringify(VALID) }), OPTIONS);
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ ok: true });
  });
});

describe('POST /api/contact: JSON (400)', () => {
  it.each([
    ['empty body', ''],
    ['not JSON', 'name=Ada'],
    ['truncated', '{"name":"Ada"'],
    ['trailing comma', '{"name":"Ada",}'],
  ])('refuses %s', async (_label, body) => {
    const response = await handleContact(request({ body }), OPTIONS);
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('invalid_json');
  });

  it.each([
    ['__proto__', '{"__proto__":{"isAdmin":true}}'],
    ['constructor', '{"constructor":{"prototype":{"x":1}}}'],
    ['nested prototype', '{"name":{"prototype":1}}'],
  ])('refuses a %s key', async (_label, body) => {
    const response = await handleContact(request({ body }), OPTIONS);
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('invalid_json');
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  it('refuses __proto__ hidden among valid fields', async () => {
    // Prepend the key to the valid object's members: `{"__proto__":…,"name":…}`.
    const body = `{"__proto__":{"polluted":1},${JSON.stringify(VALID).slice(1)}`;
    expect((await handleContact(request({ body }), OPTIONS)).status).toBe(400);
  });
});

describe('POST /api/contact: validation (422)', () => {
  async function fieldsOf(payload: unknown): Promise<Record<string, string>> {
    const response = await handleContact(request({ body: JSON.stringify(payload) }), OPTIONS);
    expect(response.status).toBe(422);
    const body: { ok: boolean; error: { code: string; fields: Record<string, string> } } =
      await response.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('validation_failed');
    return body.error.fields;
  }

  it.each([
    ['an empty object', {}],
    ['an array', [VALID]],
    ['a string', 'hello'],
    ['null', null],
  ])('refuses %s', async (_label, payload) => {
    await fieldsOf(payload);
  });

  it('names every failing field with its own message', async () => {
    const fields = await fieldsOf({ ...VALID, email: 'nope', budget: 'a lot', consent: false });
    expect(Object.keys(fields).sort()).toEqual(['budget', 'consent', 'email']);
    expect(fields.email).toBe('Enter a valid email address.');
  });

  it('refuses unknown keys without echoing them', async () => {
    const response = await handleContact(
      request({ body: JSON.stringify({ ...VALID, '<img src=x onerror=alert(1)>': 1 }) }),
      OPTIONS,
    );
    expect(response.status).toBe(422);
    const text = await response.text();
    expect(text).not.toContain('onerror');
    expect(text).not.toContain('<img');
  });

  it('never echoes a malicious value back', async () => {
    const payload = '<script>alert(document.cookie)</script>';
    const response = await handleContact(
      request({ body: JSON.stringify({ ...VALID, name: `${payload}\r\nBcc: x@evil.example` }) }),
      OPTIONS,
    );
    expect(response.status).toBe(422);
    const text = await response.text();
    expect(text).not.toContain('script');
    expect(text).not.toContain('evil');
  });

  it('refuses a filled form whose types are wrong (arrays, objects, huge numbers)', async () => {
    const fields = await fieldsOf({
      ...VALID,
      name: ['Ada'],
      message: { text: 'hi' },
      elapsedMs: 1e308,
    });
    expect(Object.keys(fields).sort()).toEqual(['elapsedMs', 'message', 'name']);
  });
});

describe('POST /api/contact: Turnstile (400)', () => {
  const send = (options: ContactOptions, headers: Record<string, string> = {}) =>
    handleContact(request({ body: JSON.stringify(VALID), headers }), options);

  it('rejects a fake token that siteverify refuses with 400 captcha_failed', async () => {
    const { stub } = siteverify({ success: false, 'error-codes': ['invalid-input-response'] });
    const response = await send(optionsWith(stub));
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('captcha_failed');
  });

  it.each([
    ['a replayed token', { success: false, 'error-codes': ['timeout-or-duplicate'] }],
    ['another hostname', { ...PASS, hostname: 'evil.example' }],
    ['a missing hostname', { success: true, action: 'contact' }],
    ['another action', { ...PASS, action: 'lead' }],
    ['a missing action', { success: true, hostname: 'lejliczijad.com' }],
    ['a truthy non-boolean success', { ...PASS, success: 'true' }],
  ])('rejects %s', async (_label, body) => {
    const response = await send(optionsWith(siteverify(body).stub));
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('captcha_failed');
  });

  it('sends secret, token, CF-Connecting-IP and an idempotency key, never X-Forwarded-For', async () => {
    const { stub, calls } = siteverify(PASS);
    await send(optionsWith(stub), {
      'CF-Connecting-IP': '203.0.113.7',
      'X-Forwarded-For': '198.51.100.1',
    });
    expect(calls).toHaveLength(1);
    const form = calls[0];
    expect(form?.get('secret')).toBe(REAL_SECRET);
    expect(form?.get('response')).toBe(VALID.turnstileToken);
    expect(form?.get('remoteip')).toBe('203.0.113.7');
    expect(form?.get('idempotency_key')).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('omits remoteip without CF-Connecting-IP', async () => {
    const { stub, calls } = siteverify(PASS);
    await send(optionsWith(stub), { 'X-Forwarded-For': '198.51.100.1' });
    expect(calls[0]?.has('remoteip')).toBe(false);
  });

  it('does not call siteverify for an invalid body', async () => {
    const { stub, calls } = siteverify(PASS);
    const response = await handleContact(
      request({ body: JSON.stringify({ ...VALID, turnstileToken: '' }) }),
      optionsWith(stub),
    );
    expect(response.status).toBe(422);
    expect(calls).toHaveLength(0);
  });

  it('answers 503 internal_error when siteverify is down, retrying once with the same key', async () => {
    const { stub, calls } = siteverify({ error: 'oops' }, 500);
    const response = await send(optionsWith(stub));
    expect(response.status).toBe(503);
    expect(await errorCode(response)).toBe('internal_error');
    expect(calls).toHaveLength(2);
    expect(calls[0]?.get('idempotency_key')).toBe(calls[1]?.get('idempotency_key'));
  });

  it('answers 503 when the network fails', async () => {
    const failing: typeof fetch = () => Promise.reject(new TypeError('network'));
    const response = await send(optionsWith(failing));
    expect(response.status).toBe(503);
  });

  it('answers 503 and does not call siteverify without a secret', async () => {
    const { stub, calls } = siteverify(PASS);
    const response = await send(optionsWith(stub, ''));
    expect(response.status).toBe(503);
    expect(calls).toHaveLength(0);
  });

  it('refuses a Cloudflare test secret in production', async () => {
    const { stub, calls } = siteverify({ success: true, hostname: 'example.com' });
    const response = await send(optionsWith(stub, '1x0000000000000000000000000000000AA'));
    expect(response.status).toBe(503);
    expect(calls).toHaveLength(0);
  });

  it('accepts a test validation outside production (hostname example.com, no action)', async () => {
    const { stub } = siteverify({ success: true, hostname: 'example.com', 'error-codes': [] });
    const options = optionsWith(stub, '1x0000000000000000000000000000000AA');
    options.turnstile = { ...options.turnstile, allowTestSecret: true };
    const response = await send(options);
    expect(response.status).toBe(200);
  });

  it('never echoes the token in the error', async () => {
    const { stub } = siteverify({ success: false, 'error-codes': ['invalid-input-response'] });
    expect(await (await send(optionsWith(stub))).text()).not.toContain('DUMMY');
  });
});

// Steps 7–8 (P1.CONT.08). The miniflare bindings in vitest.config.ts mirror cloudflare.config.ts, so the
// per-minute limit is the real Rate Limiting simulator, not a stub. Each test uses its own IP,
// because the bindings keep their state for the whole file.
function realBindings(): { perMinute: RateLimiter; daily: CounterStore } {
  if (!isRateLimiter(env.RL_FORMS) || !isCounterStore(env.RL_DAILY)) {
    throw new Error('RL_FORMS and RL_DAILY must be bound in vitest.config.ts');
  }
  return { perMinute: env.RL_FORMS, daily: env.RL_DAILY };
}

function limited(stub: typeof fetch, extra: Partial<ContactOptions['rateLimit']> = {}) {
  return optionsWith(stub, REAL_SECRET, { ...realBindings(), salt: SALT, ...extra });
}

const submit = (options: ContactOptions, headers: Record<string, string>, body: unknown = VALID) =>
  handleContact(request({ body: JSON.stringify(body), headers }), options);

describe('POST /api/contact: honeypot and fill time (silent 200)', () => {
  it.each([
    ['a filled honeypot', { website: 'https://spam.example' }],
    ['a submit under 3 s', { elapsedMs: 2999 }],
  ])('fakes success for %s without siteverify or a counter', async (_label, patch) => {
    const verify = siteverify(PASS);
    const events: LogEvent[] = [];
    const options = { ...limited(verify.stub), log: (entry: LogEvent) => events.push(entry) };
    const response = await submit(
      options,
      { 'CF-Connecting-IP': '198.51.100.1' },
      { ...VALID, ...patch },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ ok: true });
    expect(verify.calls).toHaveLength(0);
    expect(events).toEqual([expect.objectContaining({ event: 'spam_dropped' })]);
    expect(JSON.stringify(events)).not.toContain('spam.example');
  });

  it('lets a slow human with an empty honeypot through to the next steps', async () => {
    const verify = siteverify(PASS);
    const response = await submit(limited(verify.stub), { 'CF-Connecting-IP': '198.51.100.2' });
    expect(response.status).toBe(200);
    expect(verify.calls).toHaveLength(1);
  });
});

describe('POST /api/contact: rate limit (429)', () => {
  it('answers the sixth request in a minute with 429 and Retry-After', async () => {
    const verify = siteverify(PASS);
    const options = limited(verify.stub);
    const headers = { 'CF-Connecting-IP': '198.51.100.10' };
    for (let i = 0; i < 5; i++) expect((await submit(options, headers)).status).toBe(200);
    const response = await submit(options, headers);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(await errorCode(response)).toBe('rate_limited');
    // Siteverify was never called for the refused request.
    expect(verify.calls).toHaveLength(5);
  });

  it('ignores X-Forwarded-For, so rotating it does not reset the limit', async () => {
    const options = limited(siteverify(PASS).stub);
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const headers = { 'CF-Connecting-IP': '198.51.100.11', 'X-Forwarded-For': `10.0.0.${i}` };
      statuses.push((await submit(options, headers)).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it('keeps a separate budget per IP', async () => {
    const options = limited(siteverify(PASS).stub);
    for (let i = 0; i < 6; i++) await submit(options, { 'CF-Connecting-IP': '198.51.100.12' });
    expect((await submit(options, { 'CF-Connecting-IP': '198.51.100.13' })).status).toBe(200);
  });

  it('refuses past the daily limit until UTC midnight', async () => {
    const options = limited(siteverify(PASS).stub, {
      dailyLimit: 2,
      now: () => new Date('2027-03-10T18:00:00Z'),
    });
    const headers = { 'CF-Connecting-IP': '198.51.100.14' };
    expect((await submit(options, headers)).status).toBe(200);
    expect((await submit(options, headers)).status).toBe(200);
    const response = await submit(options, headers);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe(String(6 * 60 * 60));
  });

  it('answers 503 and skips siteverify when a binding is missing', async () => {
    const verify = siteverify(PASS);
    const options = limited(verify.stub, { daily: undefined });
    const response = await submit(options, { 'CF-Connecting-IP': '198.51.100.15' });
    expect(response.status).toBe(503);
    expect(await errorCode(response)).toBe('internal_error');
    expect(verify.calls).toHaveLength(0);
  });
});

// Step 10 (P1.CONT.11): delivery through Resend, stubbed so no test sends a real email.
describe('POST /api/contact: delivery (502)', () => {
  const deliver = (resendStub: typeof fetch, events: LogEvent[] = []) => {
    const options = optionsWith(siteverify(PASS).stub, REAL_SECRET, NO_LIMIT, resendStub);
    options.log = (entry) => events.push(entry);
    return handleContact(request({ body: JSON.stringify(VALID) }), options);
  };

  it('sends the notification to CONTACT_TO from MAIL_FROM, with the visitor only as reply_to', async () => {
    const mail = resend(SENT);
    expect((await deliver(mail.stub)).status).toBe(200);
    expect(mail.calls).toHaveLength(2);
    const body = mail.calls[0]?.body;
    expect(body?.from).toBe('Zijad Lejlić <support@lejliczijad.com>');
    expect(body?.to).toEqual(['support@lejliczijad.com']);
    expect(body?.reply_to).toBe('ada@example.com');
    expect(body?.subject).toBe('New project inquiry from Ada Lovelace');
    expect(mail.calls[0]?.headers.get('Authorization')).toBe('Bearer re_test_key');
  });

  it('answers 502 "Please email me directly" when Resend is down, after one retry', async () => {
    const mail = resend(RESEND_DOWN);
    const events: LogEvent[] = [];
    const response = await deliver(mail.stub, events);
    expect(response.status).toBe(502);
    const body: { error: { code: string; message: string } } = await response.json();
    expect(body.error.code).toBe('delivery_failed');
    expect(body.error.message).toContain('Please email me directly');
    expect(mail.calls).toHaveLength(2);
    expect(events).toEqual([
      expect.objectContaining({ event: 'email_failed', reason: 'unavailable', status: 503 }),
    ]);
  });

  it('then sends the fixed confirmation to the visitor, with nothing they typed in it', async () => {
    const mail = resend(SENT);
    const input = { ...VALID, name: 'Visit spam.example now', company: 'Evil <b>Co</b>' };
    const options = optionsWith(siteverify(PASS).stub, REAL_SECRET, NO_LIMIT, mail.stub);
    expect((await handleContact(request({ body: JSON.stringify(input) }), options)).status).toBe(
      200,
    );
    const confirmation = mail.calls[1]?.body;
    expect(confirmation?.to).toEqual(['ada@example.com']);
    expect(confirmation?.from).toBe('Zijad Lejlić <support@lejliczijad.com>');
    expect(confirmation?.reply_to).toBeUndefined();
    expect(confirmation?.subject).toBe('Thanks, I got your message | Zijad Lejlić');
    const sent = JSON.stringify(confirmation);
    for (const typed of ['spam.example', 'Evil', 'booking system']) {
      expect(sent).not.toContain(typed);
    }
  });

  it('hands the confirmation to waitUntil instead of holding the response', async () => {
    const mail = resend(SENT);
    const pending: Array<Promise<unknown>> = [];
    const options = optionsWith(siteverify(PASS).stub, REAL_SECRET, NO_LIMIT, mail.stub);
    options.waitUntil = (promise) => pending.push(promise);
    expect((await handleContact(request({ body: JSON.stringify(VALID) }), options)).status).toBe(
      200,
    );
    expect(pending).toHaveLength(1);
    await Promise.all(pending);
    expect(mail.calls).toHaveLength(2);
  });

  it('still answers 200 when only the confirmation fails, and logs it without personal data', async () => {
    const mail = resend(SENT, RESEND_DOWN);
    const events: LogEvent[] = [];
    expect((await deliver(mail.stub, events)).status).toBe(200);
    // One notification, then the confirmation and its single retry.
    expect(mail.calls).toHaveLength(3);
    expect(events).toEqual([
      expect.objectContaining({
        event: 'email_failed',
        template: 'contact-autoreply',
        reason: 'unavailable',
        status: 503,
      }),
    ]);
    expect(JSON.stringify(events)).not.toContain('ada@example.com');
  });

  it('sends no confirmation when the notification fails', async () => {
    const mail = resend(RESEND_DOWN);
    expect((await deliver(mail.stub)).status).toBe(502);
    expect(mail.calls.every((call) => JSON.stringify(call.body.to) !== '["ada@example.com"]')).toBe(
      true,
    );
  });

  it('answers 502 when Resend cannot be reached at all', async () => {
    const failing: typeof fetch = () => Promise.reject(new TypeError('network'));
    expect((await deliver(failing)).status).toBe(502);
  });

  it('logs no personal data when delivery fails', async () => {
    const events: LogEvent[] = [];
    await deliver(resend(RESEND_DOWN).stub, events);
    const logged = JSON.stringify(events);
    for (const value of ['ada@example.com', 'Ada', 'booking system', 'DUMMY']) {
      expect(logged).not.toContain(value);
    }
  });

  it('answers 503 without calling Resend when the API key is missing', async () => {
    const mail = resend(SENT);
    const options = optionsWith(siteverify(PASS).stub, REAL_SECRET, NO_LIMIT, mail.stub);
    options.email = { ...options.email, apiKey: '' };
    const response = await handleContact(request({ body: JSON.stringify(VALID) }), options);
    expect(response.status).toBe(503);
    expect(await errorCode(response)).toBe('internal_error');
    expect(mail.calls).toHaveLength(0);
  });

  it('does not send anything for a failed captcha', async () => {
    const mail = resend(SENT);
    const verify = siteverify({ success: false, 'error-codes': ['invalid-input-response'] });
    const options = optionsWith(verify.stub, REAL_SECRET, NO_LIMIT, mail.stub);
    expect((await handleContact(request({ body: JSON.stringify(VALID) }), options)).status).toBe(
      400,
    );
    expect(mail.calls).toHaveLength(0);
  });
});
