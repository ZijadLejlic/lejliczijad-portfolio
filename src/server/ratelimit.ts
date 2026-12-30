// Rate limits for form endpoints (tech.md §9.1 step 8, P1.CONT.08):
// - per minute: the Workers Rate Limiting binding (`RL_FORMS`, 5 requests / 60 s per key);
// - per day: a KV counter (`RL_DAILY`, 20 requests per IP per UTC day, all form endpoints).
// The visitor IP comes only from `CF-Connecting-IP` and is never stored or sent anywhere raw:
// every key is a salted SHA-256 that also changes every day. An IPv6 visitor is counted by network.

import type { Logger } from '@/server/log';

/** Rate Limiting binding (developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/). */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** The two KV methods the daily counter needs. */
export interface CounterStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/** Must match `simple.period` of `RL_FORMS` in cloudflare.config.ts; also sent as `Retry-After`. */
export const MINUTE_PERIOD_S = 60;

/** Requests per IP per UTC day across all form endpoints (tech.md §9.1). */
export const DAILY_LIMIT = 20;

/** The shortest `expirationTtl` KV accepts. */
export const MIN_KV_TTL_S = 60;

export function isRateLimiter(value: unknown): value is RateLimiter {
  return typeof value === 'object' && value !== null && 'limit' in value;
}

export function isCounterStore(value: unknown): value is CounterStore {
  return typeof value === 'object' && value !== null && 'get' in value && 'put' in value;
}

export interface RateLimitConfig {
  /** Endpoint name, part of the per-minute key so each form has its own budget. */
  endpoint: string;
  perMinute: RateLimiter | undefined;
  /**
   * `undefined` means the binding is missing (a deploy mistake, fails closed). `'disabled'` is a
   * deliberate choice, for endpoints that only need the per-minute limit.
   */
  daily: CounterStore | 'disabled' | undefined;
  /** `IP_HASH_SALT` secret. */
  salt: string;
  dailyLimit?: number;
  now?: () => Date;
  log?: Logger;
}

export type RateLimitResult =
  | { ok: true }
  | { ok: false; reason: 'minute' | 'daily'; retryAfter: number }
  | { ok: false; reason: 'misconfigured' };

/** `YYYY-MM-DD` in UTC. */
export function utcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whole seconds until the next UTC midnight, at least 1. */
export function secondsUntilUtcMidnight(date: Date): number {
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - date.getTime()) / 1000));
}

const IPV4_MAPPED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
const IPV6_GROUPS = 8;
/** Groups of the /64 prefix, the smallest network a provider hands to one customer. */
const IPV6_NETWORK_GROUPS = 4;

/**
 * What the limits count: an IPv4 address as it is, an IPv6 address as its /64 network. One home
 * connection or server owns a whole /64 (2^64 addresses), so counting single addresses would let
 * one visitor take a new one for every request and never meet a limit (P3.SEC.11).
 */
export function rateLimitSubject(ip: string): string {
  if (!ip.includes(':')) return ip;
  const mapped = IPV4_MAPPED.exec(ip)?.[1];
  if (mapped) return mapped;
  const [head = '', tail] = ip.toLowerCase().split('::');
  const left = head === '' ? [] : head.split(':');
  const right = tail ? tail.split(':') : [];
  const zeros = tail === undefined ? 0 : Math.max(0, IPV6_GROUPS - left.length - right.length);
  const groups = [...left, ...Array.from({ length: zeros }, () => '0'), ...right];
  const network = groups
    .slice(0, IPV6_NETWORK_GROUPS)
    .map((group) => group.replace(/^0+(?=.)/, ''));
  return `${network.join(':')}::/64`;
}

/** `sha256(ip + salt + YYYY-MM-DD)` as hex: the only form an IP may take in keys and logs. */
export async function hashIp(ip: string, salt: string, day: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + salt + day));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Without CF-Connecting-IP (never the case behind Cloudflare) all such requests share one bucket,
// so a missing header cannot be used to skip the limit.
const UNKNOWN_IP = 'unknown';

/**
 * Checks the per-minute limit first, then the daily one. A missing binding or salt is a deploy
 * mistake and fails closed (`misconfigured`). A binding that throws at runtime fails open: the
 * request goes on to the next check (Turnstile for forms, the signed token for the guide PDF),
 * and the error is logged.
 */
export async function checkRateLimit(
  ip: string | null,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const { perMinute, daily, salt, endpoint } = config;
  if (!perMinute || !daily || salt === '') return { ok: false, reason: 'misconfigured' };
  const now = (config.now ?? (() => new Date()))();
  const log = config.log ?? (() => undefined);
  const day = utcDate(now);
  const ipHash = await hashIp(rateLimitSubject(ip ?? UNKNOWN_IP), salt, day);

  try {
    const { success } = await perMinute.limit({ key: `${endpoint}:${ipHash}` });
    if (!success) {
      log({ event: 'rate_limited', endpoint, scope: 'minute', ipHash });
      return { ok: false, reason: 'minute', retryAfter: MINUTE_PERIOD_S };
    }
  } catch {
    log({ event: 'rate_limit_error', endpoint, scope: 'minute' });
  }

  if (daily === 'disabled') return { ok: true };

  // KV has no atomic increment, so parallel requests can both read the same count. That lets a
  // burst slip one or two over 20 per day, which is fine: the per-minute binding caps bursts.
  const key = `daily:${day}:${ipHash}`;
  try {
    const count = Number.parseInt((await daily.get(key)) ?? '0', 10) || 0;
    if (count >= (config.dailyLimit ?? DAILY_LIMIT)) {
      log({ event: 'rate_limited', endpoint, scope: 'daily', ipHash });
      return { ok: false, reason: 'daily', retryAfter: secondsUntilUtcMidnight(now) };
    }
    // The counter is useless after midnight. Expiring it then also keeps the Privacy Policy's
    // "at most 24 hours", which a fixed TTL restarted by every write would not.
    const expirationTtl = Math.max(MIN_KV_TTL_S, secondsUntilUtcMidnight(now));
    await daily.put(key, String(count + 1), { expirationTtl });
  } catch {
    log({ event: 'rate_limit_error', endpoint, scope: 'daily' });
  }
  return { ok: true };
}
