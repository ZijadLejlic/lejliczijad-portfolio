import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { ESTIMATE_CALL_URL } from '@/server/email/templates/estimate-client';
import { handleEstimateEmail, type EstimateEmailOptions } from '@/server/estimate-email';
import type { LogEvent } from '@/server/log';
import { isRateLimiter } from '@/server/ratelimit';

import { PRICING } from '../fixtures/pricing';

// POST /api/estimate/email (tech.md §9.3, P2.EST.10) inside workerd. The shared form checks are
// covered in detail by contact.test.ts and lead.test.ts; here each is checked once, plus what is
// this endpoint's own: the answers, the price it computes itself and the two emails.
const SITE = 'https://lejliczijad.com';

const ANSWERS = {
  type: 'business',
  pages: 7,
  fastTrack: false,
  features: ['seo'],
  integrations: 1,
  extraLanguages: 0,
  contentPages: 0,
};
const VALID = {
  name: 'Ada Lovelace',
  email: 'Ada@Example.com',
  consent: true,
  website: '',
  elapsedMs: 12_000,
  turnstileToken: 'XXXX.DUMMY.TOKEN',
  answers: ANSWERS,
};
// Hours 100+20+11+10 = 141 and 200+40+12+20 = 272, at 10 and 20 an hour, rounded out to 100.
const PRICE = '€1,400 – €5,500';

interface Mail {
  to: string[];
  subject: string;
  html: string;
  text: string;
  reply_to?: string;
}

function setup(patch: Partial<EstimateEmailOptions> = {}, captcha: object = {}, resend = 200) {
  const verified: URLSearchParams[] = [];
  const mails: Mail[] = [];
  const events: LogEvent[] = [];
  const options: EstimateEmailOptions = {
    allowedOrigins: [SITE],
    turnstile: {
      secret: '0x4AAAAAAAtestRealLookingSecret',
      hostnames: ['lejliczijad.com'],
      allowTestSecret: false,
      fetch: (_url, init) => {
        verified.push(new URLSearchParams(String(init?.body)));
        const answer = { success: true, hostname: 'lejliczijad.com', action: 'estimate' };
        return Promise.resolve(Response.json({ ...answer, ...captcha }));
      },
    },
    rateLimit: {
      perMinute: { limit: () => Promise.resolve({ success: true }) },
      daily: 'disabled',
      salt: 's'.repeat(32),
    },
    pricing: JSON.stringify(PRICING),
    email: {
      apiKey: 're_test_key',
      from: 'Zijad Lejlić <support@lejliczijad.com>',
      retryDelayMs: 0,
      fetch: (_url, init) => {
        mails.push(JSON.parse(String(init?.body)) as Mail);
        const body = resend === 200 ? { id: 'email-1' } : { name: 'service_unavailable' };
        return Promise.resolve(Response.json(body, { status: resend }));
      },
    },
    notifyTo: 'support@lejliczijad.com',
    log: (entry) => events.push(entry),
    now: () => new Date('2027-01-10T12:00:00Z'),
    ...patch,
  };
  const send = (body: unknown = VALID, headers = {}) =>
    handleEstimateEmail(
      new Request(`${SITE}/api/estimate/email`, {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', Origin: SITE, ...headers },
      }),
      options,
    );
  return { send, verified, mails, events };
}

describe('POST /api/estimate/email: the two emails', () => {
  it('emails the visitor the estimate that the server computed', async () => {
    const { send, mails, events } = setup();
    const response = await send();
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ ok: true });
    expect(mails).toHaveLength(2);
    expect(mails[0]?.to).toEqual(['ada@example.com']);
    expect(mails[0]?.reply_to).toBeUndefined();
    for (const part of [mails[0]?.html, mails[0]?.text]) {
      expect(part).toContain(PRICE);
      expect(part).toContain('7 pages');
      expect(part).toContain('SEO setup');
      expect(part).toContain(ESTIMATE_CALL_URL);
    }
    expect(events).toEqual([]);
  });

  it('tells Zijad who asked and what they chose, with Reply-To', async () => {
    const { send, mails } = setup();
    await send();
    expect(mails[1]?.to).toEqual(['support@lejliczijad.com']);
    expect(mails[1]?.reply_to).toBe('ada@example.com');
    expect(mails[1]?.subject).toBe('New estimate request from Ada Lovelace');
    expect(mails[1]?.text).toContain(PRICE);
    expect(mails[1]?.text).toContain('SEO setup');
  });

  it('puts nothing the visitor typed into the email to the visitor', async () => {
    const { send, mails } = setup();
    await send({ ...VALID, name: 'Visit spam.example <b>now</b>' });
    expect(JSON.stringify(mails[0])).not.toContain('spam.example');
    expect(mails[1]?.html).not.toContain('<b>now');
  });

  it('does not make the visitor wait for the notification', async () => {
    const background: Promise<unknown>[] = [];
    const { send } = setup({ waitUntil: (promise) => background.push(promise) });
    expect((await send()).status).toBe(200);
    expect(background).toHaveLength(1);
    await Promise.all(background);
  });

  it('still succeeds when only the notification fails', async () => {
    const { send, mails, events } = setup({ notifyTo: '' });
    expect((await send()).status).toBe(200);
    expect(mails).toHaveLength(1);
    expect(events).toEqual([
      expect.objectContaining({ event: 'email_failed', template: 'estimate-notify' }),
    ]);
  });
});

describe('POST /api/estimate/email: protection', () => {
  it.each([
    ['a price next to the answers', { priceLow: 1 }],
    ['a price inside the answers', { answers: { ...ANSWERS, priceLow: 1 } }],
    ['a field of another project type', { answers: { ...ANSWERS, roles: 2 } }],
    ['a number over its limit', { answers: { ...ANSWERS, pages: 101 } }],
    ['no answers', { answers: undefined }],
    ['two recipients', { email: 'a@example.com,b@example.com' }],
    ['a CRLF in the address', { email: 'a@example.com\r\nBcc: b@example.com' }],
    ['no consent', { consent: false }],
  ])('refuses %s with 422 and sends nothing', async (_label, patch) => {
    const { send, verified, mails } = setup();
    const response = await send({ ...VALID, ...patch });
    expect(response.status).toBe(422);
    expect(await response.text()).not.toMatch(/priceLow|roles/u);
    expect(verified).toHaveLength(0);
    expect(mails).toHaveLength(0);
  });

  it('refuses another origin', async () => {
    const { send, mails } = setup();
    expect((await send(VALID, { Origin: 'https://evil.example' })).status).toBe(403);
    expect(mails).toHaveLength(0);
  });

  it.each([
    ['a filled honeypot', { website: 'https://spam.example' }],
    ['a submit under 3 s', { elapsedMs: 2999 }],
  ])('fakes success for %s and sends nothing', async (_label, patch) => {
    const { send, mails, events } = setup();
    const response = await send({ ...VALID, ...patch });
    expect(await response.json()).toStrictEqual({ ok: true });
    expect(mails).toHaveLength(0);
    expect(events).toEqual([
      expect.objectContaining({ event: 'spam_dropped', endpoint: 'estimate-email' }),
    ]);
  });

  it('answers the sixth request in a minute with 429 (real binding)', async () => {
    if (!isRateLimiter(env.RL_FORMS)) throw new Error('RL_FORMS must be bound');
    const { send, mails } = setup({
      rateLimit: { perMinute: env.RL_FORMS, daily: 'disabled', salt: 's'.repeat(32) },
    });
    const headers = { 'CF-Connecting-IP': '198.51.100.60' };
    for (let i = 0; i < 5; i++) expect((await send(VALID, headers)).status).toBe(200);
    expect((await send(VALID, headers)).status).toBe(429);
    expect(mails).toHaveLength(10);
  });

  it.each([
    ['a refused token', { success: false, 'error-codes': ['invalid-input-response'] }],
    ['a token from the guide form', { action: 'lead' }],
    ['a token from another site', { hostname: 'evil.example' }],
  ])('refuses %s with captcha_failed', async (_label, captcha) => {
    const { send, mails } = setup({}, captcha);
    const response = await send();
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'captcha_failed' } });
    expect(mails).toHaveLength(0);
  });
});

describe('POST /api/estimate/email: failures', () => {
  it.each(['', '{', JSON.stringify({ ...PRICING, rate: 'x' })])(
    'answers 503 and sends nothing for the price list %j',
    async (pricing) => {
      const { send, mails, events } = setup({ pricing });
      expect((await send()).status).toBe(503);
      expect(mails).toHaveLength(0);
      expect(events).toEqual([
        { event: 'misconfigured', endpoint: 'estimate-email', step: 'pricing' },
      ]);
    },
  );

  it('answers 502 when Resend is down and logs neither the visitor nor a price', async () => {
    const { send, mails, events } = setup({}, {}, 503);
    expect((await send()).status).toBe(502);
    expect(mails).toHaveLength(2); // one retry, and no notification
    expect(events).toEqual([
      expect.objectContaining({ event: 'email_failed', template: 'estimate-client', status: 503 }),
    ]);
    expect(JSON.stringify(events)).not.toMatch(/ada|€|1,400|DUMMY/iu);
  });
});
