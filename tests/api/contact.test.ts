import { describe, expect, it } from 'vitest';

import { handleContact } from '@/server/contact';
import {
  allowedOrigins,
  guardContentLength,
  guardContentType,
  guardOrigin,
  MAX_BODY_BYTES,
  readBody,
} from '@/server/http';

// Transport guards of POST /api/contact (tech.md §9.1 steps 1–4, P1.CONT.05), run inside workerd.
const SITE = 'https://lejliczijad.com';
const URL_ = `${SITE}/api/contact`;
const OPTIONS = { allowedOrigins: [SITE] };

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

  it('never accepts a valid request until spam checks and delivery exist', async () => {
    const response = await handleContact(request({ body: JSON.stringify(VALID) }), OPTIONS);
    expect(response.status).toBe(501);
    expect(await errorCode(response)).toBe('internal_error');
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
