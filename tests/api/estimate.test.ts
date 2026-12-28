import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { ESTIMATE_MAX_BODY_BYTES, handleEstimate, type EstimateOptions } from '@/server/estimate';
import type { LogEvent } from '@/server/log';
import { isRateLimiter } from '@/server/ratelimit';

import { PRICING } from '../fixtures/pricing';

// POST /api/estimate (tech.md §9.3, P2.EST.09) inside workerd. The transport guards are covered in
// detail by contact.test.ts; here each step is checked once, plus the order and what is returned.
const SITE = 'https://lejliczijad.com';

const LANDING = {
  type: 'landing',
  fastTrack: false,
  features: [],
  integrations: 0,
  extraLanguages: 0,
  contentPages: 0,
};

function setup(patch: Partial<EstimateOptions> = {}) {
  const events: LogEvent[] = [];
  const keys: string[] = [];
  const options: EstimateOptions = {
    allowedOrigins: [SITE],
    rateLimit: {
      perMinute: {
        limit: ({ key }) => {
          keys.push(key);
          return Promise.resolve({ success: true });
        },
      },
      salt: 's'.repeat(32),
    },
    pricing: JSON.stringify(PRICING),
    log: (entry) => events.push(entry),
    ...patch,
  };
  const send = (body: unknown = LANDING, init: RequestInit = {}, headers = {}) =>
    handleEstimate(
      new Request(`${SITE}/api/estimate`, {
        method: 'POST',
        body: typeof body === 'string' ? body : JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', Origin: SITE, ...headers },
        ...init,
      }),
      options,
    );
  return { send, events, keys };
}

async function errorOf(response: Response) {
  const body: { ok: boolean; error: { code: string } } = await response.json();
  expect(body.ok).toBe(false);
  return body.error;
}

describe('POST /api/estimate: result', () => {
  it('computes the range on the server and returns nothing else', async () => {
    const { send, events } = setup();
    const response = await send();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    // 40–60 h at 10–20 per hour, 10–20 h per week (tests/fixtures/pricing.ts).
    expect(await response.json()).toEqual({
      ok: true,
      estimate: { kind: 'range', priceLow: 400, priceHigh: 1200, weeksLow: 2, weeksHigh: 6 },
    });
    expect(events).toEqual([]);
  });

  it('returns only the starting price for a project that needs scoping', async () => {
    const response = await setup().send({ ...LANDING, type: 'complex-app', roles: 1 });
    expect(await response.json()).toEqual({
      ok: true,
      estimate: { kind: 'scope', priceFrom: 9999 },
    });
  });
});

describe('POST /api/estimate: refused input', () => {
  it.each([
    ['a price', { ...LANDING, priceLow: 1 }],
    ['a rate', { ...LANDING, rate: [1, 1] }],
    ['a finished estimate', { ...LANDING, estimate: { kind: 'range', priceLow: 1 } }],
    ['an unknown type', { ...LANDING, type: 'yacht' }],
    ['a number over the limit', { ...LANDING, integrations: 1e9 }],
    ['too many features', { ...LANDING, features: Array(9).fill('seo') }],
    ['a list', [LANDING]],
    ['nothing', 'null'],
  ])('answers 422 to %s without echoing it', async (_name, body) => {
    const { send, keys } = setup();
    const response = await send(body);
    expect(response.status).toBe(422);
    expect(await errorOf(response)).toEqual({
      code: 'validation_failed',
      message: 'Please check the highlighted fields.',
    });
    expect(keys).toEqual([]);
  });

  it.each([
    ['another method', 405, { method: 'GET', body: null }, {}],
    ['another media type', 415, {}, { 'Content-Type': 'text/plain' }],
    ['another origin', 403, {}, { Origin: 'https://lejliczijad.com.evil.com' }],
    ['a prototype key', 400, { body: '{"__proto__":{}}' }, {}],
    ['broken JSON', 400, { body: '{' }, {}],
    ['a large body', 413, { body: ' '.repeat(ESTIMATE_MAX_BODY_BYTES + 1) }, {}],
  ])('refuses %s with %i', async (_name, status, init, headers) => {
    const { send, keys } = setup();
    expect((await send(LANDING, init, headers)).status).toBe(status);
    expect(keys).toEqual([]);
  });
});

describe('POST /api/estimate: rate limit', () => {
  it('answers 429 to the 11th request in a minute from the same IP', async () => {
    if (!isRateLimiter(env.RL_ESTIMATE)) throw new Error('RL_ESTIMATE is not bound');
    const { send, events } = setup({
      rateLimit: { perMinute: env.RL_ESTIMATE, salt: 's'.repeat(32) },
    });
    const from = (ip: string) => send(LANDING, {}, { 'CF-Connecting-IP': ip });
    for (let i = 0; i < 10; i += 1) expect((await from('203.0.113.7')).status).toBe(200);
    const refused = await from('203.0.113.7');
    expect(refused.status).toBe(429);
    expect(refused.headers.get('Retry-After')).toBe('60');
    expect((await from('203.0.113.8')).status).toBe(200);
    expect(JSON.stringify(events)).not.toContain('203.0.113');
  });

  it('has its own budget, apart from the forms', async () => {
    const { send, keys } = setup();
    await send();
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^estimate:[0-9a-f]{64}$/);
  });
});

describe('POST /api/estimate: deploy mistakes', () => {
  it.each([
    ['no binding', { rateLimit: { perMinute: undefined, salt: 's'.repeat(32) } }, 'rate_limit'],
    ['no price list', { pricing: '' }, 'pricing'],
    [
      'a broken price list',
      { pricing: JSON.stringify({ ...PRICING, rate: [123, 45] }) },
      'pricing',
    ],
  ])('answers 503 with %s and never leaks a number', async (_name, patch, step) => {
    const { send, events } = setup(patch);
    const response = await send();
    expect(response.status).toBe(503);
    expect((await errorOf(response)).code).toBe('internal_error');
    expect(events).toEqual([{ event: 'misconfigured', endpoint: 'estimate', step }]);
  });
});
