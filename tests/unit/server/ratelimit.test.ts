import { describe, expect, it } from 'vitest';

import type { LogEvent } from '@/server/log';
import {
  checkRateLimit,
  DAILY_LIMIT,
  hashIp,
  MIN_KV_TTL_S,
  MINUTE_PERIOD_S,
  rateLimitSubject,
  secondsUntilUtcMidnight,
  utcDate,
  type CounterStore,
  type RateLimitConfig,
  type RateLimiter,
} from '@/server/ratelimit';
import { MIN_FILL_MS, spamReason } from '@/server/spam';

const SALT = 's'.repeat(32);
const NOON = new Date('2027-03-10T12:00:00Z');

// In-memory stand-in for the Rate Limiting binding: `limit` successes per key.
function limiter(limit = 5) {
  const keys: string[] = [];
  const counts = new Map<string, number>();
  const binding: RateLimiter = {
    limit: ({ key }) => {
      keys.push(key);
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return Promise.resolve({ success: next <= limit });
    },
  };
  return { binding, keys };
}

function store() {
  const data = new Map<string, string>();
  const ttls: (number | undefined)[] = [];
  const kv: CounterStore = {
    get: (key) => Promise.resolve(data.get(key) ?? null),
    put: (key, value, options) => {
      data.set(key, value);
      ttls.push(options?.expirationTtl);
      return Promise.resolve();
    },
  };
  return { kv, data, ttls };
}

function config(overrides: Partial<RateLimitConfig> = {}) {
  const events: LogEvent[] = [];
  return {
    events,
    config: {
      endpoint: 'contact',
      perMinute: limiter().binding,
      daily: store().kv,
      salt: SALT,
      now: () => NOON,
      log: (entry: LogEvent) => events.push(entry),
      ...overrides,
    } satisfies RateLimitConfig,
  };
}

describe('spamReason', () => {
  it('passes an empty honeypot and a human fill time', () => {
    expect(spamReason({ website: '', elapsedMs: MIN_FILL_MS })).toBeNull();
  });

  it('catches a filled honeypot, even with a slow fill', () => {
    expect(spamReason({ website: 'https://spam.example', elapsedMs: 60_000 })).toBe('honeypot');
  });

  it('catches a submit faster than 3 s', () => {
    expect(spamReason({ website: '', elapsedMs: MIN_FILL_MS - 1 })).toBe('too_fast');
    expect(spamReason({ website: '', elapsedMs: 0 })).toBe('too_fast');
  });
});

describe('date helpers', () => {
  it('formats the UTC day', () => {
    expect(utcDate(new Date('2027-03-10T23:59:59Z'))).toBe('2027-03-10');
  });

  it('counts seconds to the next UTC midnight', () => {
    expect(secondsUntilUtcMidnight(NOON)).toBe(12 * 60 * 60);
    expect(secondsUntilUtcMidnight(new Date('2027-03-10T23:59:59.500Z'))).toBe(1);
  });
});

describe('hashIp', () => {
  it('is a stable SHA-256 hex that never contains the IP', async () => {
    const hash = await hashIp('203.0.113.7', SALT, '2027-03-10');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(await hashIp('203.0.113.7', SALT, '2027-03-10'));
    expect(hash).not.toContain('203');
  });

  it('changes with the salt and the day', async () => {
    const base = await hashIp('203.0.113.7', SALT, '2027-03-10');
    expect(await hashIp('203.0.113.7', 't'.repeat(32), '2027-03-10')).not.toBe(base);
    expect(await hashIp('203.0.113.7', SALT, '2027-03-11')).not.toBe(base);
  });
});

describe('checkRateLimit: per minute', () => {
  it('allows five requests and refuses the sixth with Retry-After 60', async () => {
    const { config: c, events } = config();
    for (let i = 0; i < 5; i++)
      expect(await checkRateLimit('203.0.113.7', c)).toEqual({ ok: true });
    expect(await checkRateLimit('203.0.113.7', c)).toEqual({
      ok: false,
      reason: 'minute',
      retryAfter: MINUTE_PERIOD_S,
    });
    expect(events).toEqual([
      expect.objectContaining({ event: 'rate_limited', scope: 'minute', endpoint: 'contact' }),
    ]);
  });

  it('keys by hashed IP and endpoint, never the raw IP', async () => {
    const { binding, keys } = limiter();
    await checkRateLimit('203.0.113.7', config({ perMinute: binding }).config);
    const hash = await hashIp('203.0.113.7', SALT, '2027-03-10');
    expect(keys).toEqual([`contact:${hash}`]);
  });

  it('gives each IP its own budget', async () => {
    const { config: c } = config();
    for (let i = 0; i < 5; i++) await checkRateLimit('203.0.113.7', c);
    expect((await checkRateLimit('203.0.113.8', c)).ok).toBe(true);
  });

  it('puts requests without an IP in one shared bucket', async () => {
    const { config: c } = config();
    for (let i = 0; i < 5; i++) await checkRateLimit(null, c);
    expect((await checkRateLimit(null, c)).ok).toBe(false);
  });

  it('does not count a minute-limited request against the day', async () => {
    const { kv, data } = store();
    const { config: c } = config({ daily: kv });
    for (let i = 0; i < 7; i++) await checkRateLimit('203.0.113.7', c);
    expect([...data.values()]).toEqual(['5']);
  });
});

describe('checkRateLimit: per day', () => {
  it('refuses the 21st request of the day until UTC midnight', async () => {
    const { kv } = store();
    const { config: c, events } = config({ daily: kv, perMinute: limiter(Infinity).binding });
    for (let i = 0; i < DAILY_LIMIT; i++)
      expect((await checkRateLimit('203.0.113.7', c)).ok).toBe(true);
    expect(await checkRateLimit('203.0.113.7', c)).toEqual({
      ok: false,
      reason: 'daily',
      retryAfter: 12 * 60 * 60,
    });
    expect(events.at(-1)).toMatchObject({ event: 'rate_limited', scope: 'daily' });
  });

  it('stores a dated, hashed key that expires at UTC midnight', async () => {
    const { kv, data, ttls } = store();
    await checkRateLimit('203.0.113.7', config({ daily: kv }).config);
    const hash = await hashIp('203.0.113.7', SALT, '2027-03-10');
    expect([...data.entries()]).toEqual([[`daily:2027-03-10:${hash}`, '1']]);
    expect(ttls).toEqual([12 * 60 * 60]);
  });

  it('never asks KV for a TTL below its minimum', async () => {
    const { kv, ttls } = store();
    const now = () => new Date('2027-03-10T23:59:50Z');
    await checkRateLimit('203.0.113.7', config({ daily: kv, now }).config);
    expect(ttls).toEqual([MIN_KV_TTL_S]);
  });

  it('starts over on a new UTC day', async () => {
    const { kv } = store();
    const { config: c } = config({
      daily: kv,
      perMinute: limiter(Infinity).binding,
      dailyLimit: 1,
    });
    await checkRateLimit('203.0.113.7', c);
    expect((await checkRateLimit('203.0.113.7', c)).ok).toBe(false);
    const tomorrow = { ...c, now: () => new Date('2027-03-11T00:00:01Z') };
    expect((await checkRateLimit('203.0.113.7', tomorrow)).ok).toBe(true);
  });

  it('skips the daily counter when it is deliberately disabled', async () => {
    const { config: c } = config({ daily: 'disabled', perMinute: limiter(Infinity).binding });
    for (let i = 0; i < DAILY_LIMIT + 5; i++) {
      expect(await checkRateLimit('203.0.113.7', c)).toEqual({ ok: true });
    }
  });

  it('treats a corrupt counter as zero', async () => {
    const { kv, data } = store();
    const hash = await hashIp('203.0.113.7', SALT, '2027-03-10');
    data.set(`daily:2027-03-10:${hash}`, 'garbage');
    expect((await checkRateLimit('203.0.113.7', config({ daily: kv }).config)).ok).toBe(true);
    expect(data.get(`daily:2027-03-10:${hash}`)).toBe('1');
  });
});

describe('rateLimitSubject', () => {
  it.each([
    ['an IPv4 address as it is', '203.0.113.7', '203.0.113.7'],
    ['the placeholder for a missing address', 'unknown', 'unknown'],
    ['a mapped IPv4 address as IPv4', '::ffff:203.0.113.7', '203.0.113.7'],
    ['a full IPv6 address', '2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'],
    ['a shortened IPv6 address', '2001:db8:1:2::9', '2001:db8:1:2::/64'],
    ['zeros inside the network part', '2001:db8::9', '2001:db8:0:0::/64'],
    ['leading zeros and capitals', '2001:0DB8:0001:0002::1', '2001:db8:1:2::/64'],
    ['an address that starts with zeros', '::1', '0:0:0:0::/64'],
  ])('keeps %s', (_label, ip, subject) => {
    expect(rateLimitSubject(ip)).toBe(subject);
  });

  it('tells two networks apart', () => {
    expect(rateLimitSubject('2001:db8:1:2::1')).not.toBe(rateLimitSubject('2001:db8:1:3::1'));
  });

  it('gives one /64 network a single budget', async () => {
    const { config: c } = config();
    const results = [];
    for (let i = 1; i <= 6; i++) results.push((await checkRateLimit(`2001:db8:1:2::${i}`, c)).ok);
    expect(results).toEqual([true, true, true, true, true, false]);
  });
});

describe('checkRateLimit: failures', () => {
  it.each([
    ['no per-minute binding', { perMinute: undefined }],
    ['no daily store', { daily: undefined }],
    ['no salt', { salt: '' }],
  ])('fails closed with %s', async (_label, overrides) => {
    expect(await checkRateLimit('203.0.113.7', config(overrides).config)).toEqual({
      ok: false,
      reason: 'misconfigured',
    });
  });

  it('fails open and logs when the bindings throw', async () => {
    const broken: RateLimiter = { limit: () => Promise.reject(new Error('down')) };
    const brokenKv: CounterStore = {
      get: () => Promise.reject(new Error('down')),
      put: () => Promise.reject(new Error('down')),
    };
    const { config: c, events } = config({ perMinute: broken, daily: brokenKv });
    expect(await checkRateLimit('203.0.113.7', c)).toEqual({ ok: true });
    expect(events).toEqual([
      { event: 'rate_limit_error', endpoint: 'contact', scope: 'minute' },
      { event: 'rate_limit_error', endpoint: 'contact', scope: 'daily' },
    ]);
  });

  it('never logs the raw IP', async () => {
    const { config: c, events } = config({ perMinute: limiter(0).binding });
    await checkRateLimit('203.0.113.7', c);
    expect(JSON.stringify(events)).not.toContain('203.0.113.7');
  });
});
