import { describe, expect, it } from 'vitest';

import { isTestSecret, verifyTurnstile, type TurnstileConfig } from '@/server/turnstile';

const respond =
  (...bodies: unknown[]): typeof fetch =>
  () => {
    const body = bodies.length > 1 ? bodies.shift() : bodies[0];
    return Promise.resolve(new Response(JSON.stringify(body)));
  };

const config = (fetchStub: typeof fetch): TurnstileConfig => ({
  secret: '0x4AAAAAAArealsecret',
  hostnames: ['lejliczijad.com', 'pr-1-lejliczijad.lejliczijad-79f.workers.dev'],
  allowTestSecret: false,
  fetch: fetchStub,
});

const input = { token: 'tok', action: 'contact', remoteIp: null };
const PASS = { success: true, hostname: 'lejliczijad.com', action: 'contact' };

describe('isTestSecret', () => {
  // The exact values from Cloudflare's testing page.
  it.each([
    '1x0000000000000000000000000000000AA',
    '2x0000000000000000000000000000000AA',
    '3x0000000000000000000000000000000AA',
  ])('recognises %s', (secret) => {
    expect(isTestSecret(secret)).toBe(true);
  });

  it('does not match real-looking secrets', () => {
    expect(isTestSecret('0x4AAAAAAArealsecret')).toBe(false);
    expect(isTestSecret('1x0000000000000000000000000000000AB')).toBe(false);
  });
});

describe('verifyTurnstile', () => {
  it('accepts a matching success on any allowed hostname', async () => {
    expect(await verifyTurnstile(input, config(respond(PASS)))).toStrictEqual({ ok: true });
    const preview = { ...PASS, hostname: 'pr-1-lejliczijad.lejliczijad-79f.workers.dev' };
    expect((await verifyTurnstile(input, config(respond(preview)))).ok).toBe(true);
  });

  it.each([
    ['rejected', { success: false, 'error-codes': ['invalid-input-response'] }],
    ['hostname', { ...PASS, hostname: 'lejliczijad.com.evil.com' }],
    ['action', { ...PASS, action: 'estimate' }],
    ['misconfigured', { success: false, 'error-codes': ['invalid-input-secret'] }],
    ['unavailable', 'not an object'],
  ])('reports %s', async (reason, body) => {
    expect(await verifyTurnstile(input, config(respond(body)))).toStrictEqual({
      ok: false,
      reason,
    });
  });

  it('retries internal-error once and accepts the retry', async () => {
    const stub = respond({ success: false, 'error-codes': ['internal-error'] }, PASS);
    expect((await verifyTurnstile(input, config(stub))).ok).toBe(true);
  });

  it('does not retry a rejected token', async () => {
    let calls = 0;
    const stub: typeof fetch = () => {
      calls++;
      return Promise.resolve(new Response(JSON.stringify({ success: false })));
    };
    await verifyTurnstile(input, config(stub));
    expect(calls).toBe(1);
  });

  it('gives up after the timeout', async () => {
    const hang: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });
    const result = await verifyTurnstile(input, { ...config(hang), timeoutMs: 10 });
    expect(result).toStrictEqual({ ok: false, reason: 'unavailable' });
  });

  it('uses the given idempotency key', async () => {
    let key: string | null = null;
    const stub: typeof fetch = (_url, init) => {
      key = new URLSearchParams(String(init?.body)).get('idempotency_key');
      return Promise.resolve(new Response(JSON.stringify(PASS)));
    };
    await verifyTurnstile({ ...input, idempotencyKey: 'k-1' }, config(stub));
    expect(key).toBe('k-1');
  });
});
