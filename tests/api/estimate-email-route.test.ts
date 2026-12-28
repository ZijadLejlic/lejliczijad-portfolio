import { afterEach, describe, expect, it, vi } from 'vitest';

import { PRICING } from '../fixtures/pricing';

// The route itself: which Worker env values it needs before it may send anything (P2.EST.10).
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
  ESTIMATE_PRICING: JSON.stringify(PRICING),
  IP_HASH_SALT: 's'.repeat(32),
  MAIL_FROM: 'Zijad Lejlić <support@lejliczijad.com>',
  RL_FORMS: { limit: () => Promise.resolve({ success: true }) },
  RL_DAILY: { get: () => Promise.resolve(null), put: () => Promise.resolve() },
};
const CONTACT_TO = 'support@lejliczijad.com';

async function post(env: Record<string, unknown>) {
  worker.env = env;
  const sent: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    if (url.includes('resend')) sent.push(url);
    return Promise.resolve(
      Response.json({
        success: true,
        hostname: 'lejliczijad.com',
        action: 'estimate',
        id: 'email-1',
      }),
    );
  });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const { ALL } = await import('@/pages/api/estimate/email');
  const request = new Request(`${SITE}/api/estimate/email`, {
    method: 'POST',
    body: JSON.stringify({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      consent: true,
      website: '',
      elapsedMs: 12_000,
      turnstileToken: 'XXXX.DUMMY.TOKEN',
      answers: { type: 'promo-video', videos: 2, fastTrack: false },
    }),
    headers: { 'Content-Type': 'application/json', Origin: SITE },
  });
  const context = { request, locals: {} } as unknown as Parameters<typeof ALL>[0];
  return { response: await ALL(context), sent };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('/api/estimate/email route', () => {
  it('sends the estimate and the notification when every value is set', async () => {
    const { response, sent } = await post({ ...VARS, CONTACT_TO });
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(2);
  });

  it('still sends the estimate without CONTACT_TO', async () => {
    const { response, sent } = await post(VARS);
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(1);
  });

  it('answers 429 to the 21st request of the day', async () => {
    const RL_DAILY = { get: () => Promise.resolve('20'), put: () => Promise.resolve() };
    const { response, sent } = await post({ ...VARS, RL_DAILY });
    expect(response.status).toBe(429);
    expect(sent).toEqual([]);
  });

  it.each(Object.keys(VARS))('answers 503 and sends nothing without %s', async (name) => {
    const { response, sent } = await post({ ...VARS, [name]: undefined });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, error: { code: 'internal_error' } });
    expect(sent).toEqual([]);
  });
});
