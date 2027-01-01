import { afterEach, describe, expect, it, vi } from 'vitest';

// The route itself, not handleContact(): how it reads the Worker env decides what a missing secret
// looks like to the visitor (P1.QA.10). Forced to production, whatever the local `.env` says.
vi.mock('@/lib/deploy-env', () => ({ isProduction: true }));

const worker = vi.hoisted(() => ({ env: {} as Record<string, unknown> }));
vi.mock('cloudflare:workers', () => ({
  get env() {
    return worker.env;
  },
}));

const SITE = 'https://lejliczijad.com';

const VARS = {
  TURNSTILE_SECRET: '0x4AAAAAAAtestRealLookingSecret',
  RESEND_API_KEY: 're_test_key',
  IP_HASH_SALT: 's'.repeat(32),
  CONTACT_TO: 'support@lejliczijad.com',
  MAIL_FROM: 'Zijad Lejlić <support@lejliczijad.com>',
  RL_FORMS: { limit: () => Promise.resolve({ success: true }) },
  RL_DAILY: { get: () => Promise.resolve(null), put: () => Promise.resolve() },
};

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

async function post(env: Record<string, unknown>, init: RequestInit = {}): Promise<Response> {
  worker.env = env;
  const { ALL } = await import('@/pages/api/contact');
  const request = new Request(`${SITE}/api/contact`, {
    method: 'POST',
    body: JSON.stringify(VALID),
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    ...init,
  });
  const context = { request, locals: {} } as unknown as Parameters<typeof ALL>[0];
  return ALL(context) as Promise<Response>;
}

// Siteverify says yes and Resend accepts; anything else would be a request the test did not expect.
function stubNetwork() {
  const urls: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    urls.push(url);
    const body = url.includes('siteverify')
      ? { success: true, hostname: 'lejliczijad.com', action: 'contact', 'error-codes': [] }
      : { id: 'email-1' };
    return Promise.resolve(new Response(JSON.stringify(body)));
  });
  return urls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('/api/contact route with an incomplete Worker env', () => {
  it('delivers when every value is set', async () => {
    const urls = stubNetwork();
    const response = await post(VARS);
    expect(response.status).toBe(200);
    expect(urls.filter((url) => url.includes('resend'))).toHaveLength(2);
  });

  it.each([
    ['TURNSTILE_SECRET', '"event":"misconfigured","endpoint":"contact","step":"turnstile"'],
    ['IP_HASH_SALT', '"event":"misconfigured","endpoint":"contact","step":"rate_limit"'],
    ['RESEND_API_KEY', '"event":"email_failed"'],
    ['CONTACT_TO', '"event":"email_failed"'],
    ['MAIL_FROM', '"event":"email_failed"'],
  ])(
    'answers 503 internal_error as JSON, sends nothing and logs it without %s',
    async (name, logged) => {
      const urls = stubNetwork();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const response = await post({ ...VARS, [name]: undefined });
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ ok: false, error: { code: 'internal_error' } });
      expect(urls.filter((url) => url.includes('resend'))).toStrictEqual([]);
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0]?.[0]).toContain(logged);
    },
  );

  it('answers 503 and sends nothing without the RL_DAILY namespace', async () => {
    const urls = stubNetwork();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect((await post({ ...VARS, RL_DAILY: undefined })).status).toBe(503);
    expect(urls).toStrictEqual([]);
  });

  it('answers 429 to the 21st request of the day', async () => {
    const urls = stubNetwork();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const RL_DAILY = { get: () => Promise.resolve('20'), put: () => Promise.resolve() };
    const response = await post({ ...VARS, RL_DAILY });
    expect(response.status).toBe(429);
    expect(urls).toStrictEqual([]);
  });

  it('refuses a salt shorter than 32 characters', async () => {
    stubNetwork();
    expect((await post({ ...VARS, IP_HASH_SALT: 'short' })).status).toBe(503);
  });

  it('still runs the transport guards without any secret', async () => {
    const response = await post({}, { method: 'PUT' });
    expect(response.status).toBe(405);
  });
});
