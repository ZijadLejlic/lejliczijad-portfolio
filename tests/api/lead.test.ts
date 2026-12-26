import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { handleLead, type LeadOptions } from '@/server/lead';
import type { LogEvent } from '@/server/log';
import { isRateLimiter } from '@/server/ratelimit';

// POST /api/lead (tech.md §9.4, P2.LEAD.04) inside workerd. The guards themselves are covered in
// detail by contact.test.ts; here each step is checked once, plus the order and the signed link.
const SITE = 'https://lejliczijad.com';
const TOKEN_SECRET = 'k'.repeat(44);
const NOW = new Date('2027-01-10T12:00:00Z');

const VALID = {
  name: 'Ada Lovelace',
  email: 'Ada@Example.com',
  consent: true,
  website: '',
  elapsedMs: 12_000,
  turnstileToken: 'XXXX.DUMMY.TOKEN',
};

interface Mail {
  to: string[];
  subject: string;
  html: string;
  text: string;
  reply_to?: string;
}

function setup(patch: Partial<LeadOptions> = {}, captcha: object = {}, resendStatus = 200) {
  const verified: URLSearchParams[] = [];
  const mails: Mail[] = [];
  const events: LogEvent[] = [];
  const options: LeadOptions = {
    allowedOrigins: [SITE],
    turnstile: {
      secret: '0x4AAAAAAAtestRealLookingSecret',
      hostnames: ['lejliczijad.com'],
      allowTestSecret: false,
      fetch: (_url, init) => {
        verified.push(new URLSearchParams(String(init?.body)));
        const answer = { success: true, hostname: 'lejliczijad.com', action: 'lead', ...captcha };
        return Promise.resolve(Response.json(answer));
      },
    },
    rateLimit: {
      perMinute: { limit: () => Promise.resolve({ success: true }) },
      daily: 'disabled',
      salt: 's'.repeat(32),
    },
    guide: { tokenSecret: TOKEN_SECRET, available: true },
    email: {
      apiKey: 're_test_key',
      from: 'Zijad Lejlić <support@lejliczijad.com>',
      retryDelayMs: 0,
      fetch: (_url, init) => {
        mails.push(JSON.parse(String(init?.body)) as Mail);
        const body = resendStatus === 200 ? { id: 'email-1' } : { name: 'service_unavailable' };
        return Promise.resolve(Response.json(body, { status: resendStatus }));
      },
    },
    log: (entry) => events.push(entry),
    notifyTo: 'support@lejliczijad.com',
    now: () => NOW,
    ...patch,
  };
  const send = (body: unknown = VALID, init: RequestInit = {}, headers = {}) =>
    handleLead(
      new Request(`${SITE}/api/lead`, {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', Origin: SITE, ...headers },
        ...init,
      }),
      options,
    );
  return { send, verified, mails, events };
}

async function errorOf(response: Response) {
  const body: { ok: boolean; error: { code: string; fields?: Record<string, string> } } =
    await response.json();
  expect(body.ok).toBe(false);
  return body.error;
}

describe('POST /api/lead: signed link', () => {
  it('emails only the visitor a link that is signed and expires in 7 days', async () => {
    const { send, mails, events } = setup();
    const response = await send();
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ ok: true }); // no link in the response
    expect(mails).toHaveLength(2);
    expect(mails[0]?.to).toEqual(['ada@example.com']);
    expect(mails[0]?.reply_to).toBeUndefined();

    const link = /https:\/\/\S+\/api\/guide\/download\?token=(\S+)/u.exec(mails[0]?.text ?? '');
    const [payload = '', signature = ''] = (link?.[1] ?? '').split('.');
    const fromBase64Url = (value: string) =>
      Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
        c.charCodeAt(0),
      );
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(TOKEN_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(signature),
      encoder.encode(payload),
    );
    expect(valid).toBe(true);
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as { exp: number };
    expect(claims.exp).toBe(NOW.getTime() / 1000 + 604_800);
    expect(events).toEqual([]);
  });

  it('tells Zijad who asked, with Reply-To and no link', async () => {
    const { send, mails } = setup();
    await send();
    expect(mails[1]?.to).toEqual(['support@lejliczijad.com']);
    expect(mails[1]?.reply_to).toBe('ada@example.com');
    expect(mails[1]?.subject).toBe('New guide request from Ada Lovelace');
    expect(JSON.stringify(mails[1])).not.toContain('token=');
  });

  it('still succeeds when only the notification fails', async () => {
    const { send, mails, events } = setup({ notifyTo: '' });
    const response = await send();
    expect(response.status).toBe(200);
    expect(mails).toHaveLength(1);
    expect(events).toEqual([
      expect.objectContaining({ event: 'email_failed', template: 'lead-notify' }),
    ]);
  });

  it('does not make the visitor wait for the notification', async () => {
    const background: Promise<unknown>[] = [];
    const { send, mails } = setup({ waitUntil: (promise) => background.push(promise) });
    expect((await send()).status).toBe(200);
    await Promise.all(background);
    expect(background).toHaveLength(1);
    expect(mails).toHaveLength(2);
  });

  it('puts nothing the visitor typed into the email to the visitor', async () => {
    const { send, mails } = setup();
    await send({ ...VALID, name: 'Visit spam.example <b>now</b>' });
    expect(JSON.stringify(mails[0])).not.toContain('spam.example');
  });
});

describe('POST /api/lead: protection', () => {
  it.each([
    ['another method', 405, { method: 'PUT' }, {}],
    ['another content type', 415, {}, { 'Content-Type': 'text/plain' }],
    ['another origin', 403, {}, { Origin: 'https://evil.example' }],
    ['a body over 16 KB', 413, { body: ' '.repeat(16 * 1024 + 1) }, {}],
    ['broken JSON', 400, { body: '{' }, {}],
    ['a __proto__ key', 400, { body: '{"__proto__":{}}' }, {}],
  ])('refuses %s with %i', async (_label, status, init, headers) => {
    const { send, verified, mails } = setup();
    expect((await send(VALID, init, headers)).status).toBe(status);
    expect(verified).toHaveLength(0);
    expect(mails).toHaveLength(0);
  });

  it('names every failing field', async () => {
    const response = await setup().send({ ...VALID, name: '', email: 'x', consent: false });
    expect(response.status).toBe(422);
    expect(Object.keys((await errorOf(response)).fields ?? {})).toEqual([
      'name',
      'email',
      'consent',
    ]);
  });

  it.each([
    ['an unknown key', { admin: true }],
    ['a contact-only field', { message: 'I need a booking system for our clinic.' }],
    ['two recipients', { email: 'a@example.com,b@example.com' }],
    ['a CRLF in the address', { email: 'a@example.com\r\nBcc: b@example.com' }],
  ])('refuses %s', async (_label, patch) => {
    const { send, mails } = setup();
    expect((await send({ ...VALID, ...patch })).status).toBe(422);
    expect(mails).toHaveLength(0);
  });

  it.each([
    ['a filled honeypot', { website: 'https://spam.example' }],
    ['a submit under 3 s', { elapsedMs: 2999 }],
  ])('fakes success for %s and sends nothing', async (_label, patch) => {
    const { send, verified, mails, events } = setup();
    const response = await send({ ...VALID, ...patch });
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ ok: true });
    expect(verified).toHaveLength(0);
    expect(mails).toHaveLength(0);
    expect(events).toEqual([expect.objectContaining({ event: 'spam_dropped', endpoint: 'lead' })]);
  });

  it('answers the sixth request in a minute with 429 (real binding)', async () => {
    if (!isRateLimiter(env.RL_FORMS)) throw new Error('RL_FORMS must be bound');
    const { send, verified, mails } = setup({
      rateLimit: { perMinute: env.RL_FORMS, daily: 'disabled', salt: 's'.repeat(32) },
    });
    const headers = { 'CF-Connecting-IP': '198.51.100.40' };
    for (let i = 0; i < 5; i++) expect((await send(VALID, {}, headers)).status).toBe(200);
    const response = await send(VALID, {}, headers);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(verified).toHaveLength(5);
    expect(mails).toHaveLength(10);
  });

  it.each([
    ['a refused token', { success: false, 'error-codes': ['invalid-input-response'] }],
    ['a token from the contact form', { action: 'contact' }],
    ['a token from another site', { hostname: 'evil.example' }],
  ])('refuses %s with captcha_failed', async (_label, captcha) => {
    const { send, mails } = setup({}, captcha);
    const response = await send();
    expect(response.status).toBe(400);
    expect((await errorOf(response)).code).toBe('captcha_failed');
    expect(mails).toHaveLength(0);
  });
});

describe('POST /api/lead: failures', () => {
  it.each([
    ['the PDF bucket is not bound', { tokenSecret: TOKEN_SECRET, available: false }],
    ['the token secret is missing', { tokenSecret: '', available: true }],
    ['the token secret is short', { tokenSecret: 'short', available: true }],
  ])('answers 503 and sends nothing when %s', async (_label, guide) => {
    const { send, mails, events } = setup({ guide });
    expect((await send()).status).toBe(503);
    expect(mails).toHaveLength(0);
    expect(events).toEqual([{ event: 'misconfigured', endpoint: 'lead', step: 'guide_link' }]);
  });

  it('answers 502 when Resend is down and logs neither the address nor the link', async () => {
    const { send, mails, events } = setup({}, {}, 503);
    const response = await send();
    expect(response.status).toBe(502);
    expect(mails).toHaveLength(2); // one retry
    expect(events).toEqual([
      expect.objectContaining({ event: 'email_failed', template: 'lead-guide', status: 503 }),
    ]);
    expect(JSON.stringify(events)).not.toMatch(/ada|token=|DUMMY/iu);
  });
});
