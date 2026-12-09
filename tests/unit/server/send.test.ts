import { describe, expect, it } from 'vitest';

import { RESEND_URL, sendEmail, type OutgoingEmail, type SendConfig } from '@/server/email/send';

// Resend stub: answers in turn with the given responses (or errors) and records each call.
function stub(...answers: Array<{ status: number; body?: unknown; raw?: string } | Error>) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchStub: typeof fetch = (url, init) => {
    calls.push({ url: String(url), init: init ?? {} });
    const answer = answers[Math.min(calls.length - 1, answers.length - 1)];
    if (answer === undefined) throw new Error('no answer configured');
    if (answer instanceof Error) return Promise.reject(answer);
    const text = answer.raw ?? JSON.stringify(answer.body ?? {});
    return Promise.resolve(new Response(text, { status: answer.status }));
  };
  return { fetchStub, calls };
}

const EMAIL: OutgoingEmail = {
  to: 'support@lejliczijad.com',
  subject: 'New project inquiry from Ada',
  html: '<p>Hi</p>',
  text: 'Hi',
  replyTo: 'ada@example.com',
};

function config(fetchStub: typeof fetch, extra: Partial<SendConfig> = {}): SendConfig {
  return {
    apiKey: 're_key',
    from: 'Zijad Lejlić <support@lejliczijad.com>',
    fetch: fetchStub,
    retryDelayMs: 0,
    ...extra,
  };
}

const OK = { status: 200, body: { id: 'abc' } };

describe('sendEmail', () => {
  it('posts the documented payload and headers to Resend', async () => {
    const { fetchStub, calls } = stub(OK);
    expect(await sendEmail(EMAIL, config(fetchStub))).toEqual({ ok: true, id: 'abc' });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe(RESEND_URL);
    expect(call?.init.method).toBe('POST');
    const headers = new Headers(call?.init.headers);
    expect(headers.get('Authorization')).toBe('Bearer re_key');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('User-Agent')).toBeTruthy();
    expect(headers.get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.parse(String(call?.init.body))).toStrictEqual({
      from: 'Zijad Lejlić <support@lejliczijad.com>',
      to: ['support@lejliczijad.com'],
      subject: 'New project inquiry from Ada',
      html: '<p>Hi</p>',
      text: 'Hi',
      reply_to: 'ada@example.com',
    });
  });

  it('leaves reply_to out when there is no safe address', async () => {
    const { fetchStub, calls } = stub(OK);
    const { replyTo: _omit, ...noReply } = EMAIL;
    await sendEmail(noReply, config(fetchStub));
    expect(JSON.parse(String(calls[0]?.init.body))).not.toHaveProperty('reply_to');
  });

  it.each([
    ['a server error', { status: 500, body: { name: 'application_error' } }],
    ['service unavailable', { status: 503, body: { name: 'service_unavailable' } }],
    ['the rate limit', { status: 429, body: { name: 'rate_limit_exceeded' } }],
    [
      'a concurrent idempotent request',
      { status: 409, body: { name: 'concurrent_idempotent_requests' } },
    ],
    ['a network error', new TypeError('fetch failed')],
    ['a 2xx without an id', { status: 200, body: {} }],
    ['a body that is not JSON', { status: 502, raw: '<html>bad gateway</html>' }],
  ])('retries once after %s, with the same idempotency key', async (_label, first) => {
    const { fetchStub, calls } = stub(first, OK);
    expect(await sendEmail(EMAIL, config(fetchStub))).toEqual({ ok: true, id: 'abc' });
    expect(calls).toHaveLength(2);
    const key = (i: number) => new Headers(calls[i]?.init.headers).get('Idempotency-Key');
    expect(key(0)).toBe(key(1));
  });

  it('gives up as unavailable after two transient failures', async () => {
    const { fetchStub, calls } = stub({ status: 503, body: { name: 'service_unavailable' } });
    expect(await sendEmail(EMAIL, config(fetchStub))).toEqual({
      ok: false,
      reason: 'unavailable',
      status: 503,
      code: 'service_unavailable',
    });
    expect(calls).toHaveLength(2);
  });

  it('reports a timeout as unavailable with no status', async () => {
    const { fetchStub } = stub(new DOMException('timed out', 'TimeoutError'));
    expect(await sendEmail(EMAIL, config(fetchStub))).toEqual({
      ok: false,
      reason: 'unavailable',
      status: null,
      code: null,
    });
  });

  it.each([
    [401, 'validation_error'],
    [403, 'validation_error'],
    [422, 'invalid_parameter'],
    [429, 'daily_quota_exceeded'],
    [429, 'monthly_quota_exceeded'],
    [409, 'invalid_idempotent_request'],
  ])('does not retry a permanent %i %s', async (status, name) => {
    const { fetchStub, calls } = stub({ status, body: { name, message: 'x' } });
    expect(await sendEmail(EMAIL, config(fetchStub))).toEqual({
      ok: false,
      reason: 'rejected',
      status,
      code: name,
    });
    expect(calls).toHaveLength(1);
  });

  it.each([
    ['API key', { apiKey: '' }],
    ['sender', { from: '' }],
  ])('refuses without calling Resend when the %s is missing', async (_label, extra) => {
    const { fetchStub, calls } = stub(OK);
    const result = await sendEmail(EMAIL, config(fetchStub, extra));
    expect(result).toMatchObject({ ok: false, reason: 'misconfigured' });
    expect(calls).toHaveLength(0);
  });

  it('passes a timeout signal to every attempt', async () => {
    const { fetchStub, calls } = stub(OK);
    await sendEmail(EMAIL, config(fetchStub, { timeoutMs: 1234 }));
    expect(calls[0]?.init.signal).toBeInstanceOf(AbortSignal);
  });
});
