import { afterEach, describe, expect, it, vi } from 'vitest';

import { PRICING } from '../fixtures/pricing';

// The route itself: which Worker env values it needs before it answers (P2.EST.09).
vi.mock('@/lib/deploy-env', () => ({ isProduction: true }));

const worker = vi.hoisted(() => ({ env: {} as Record<string, unknown> }));
vi.mock('cloudflare:workers', () => ({
  get env() {
    return worker.env;
  },
}));

const SITE = 'https://lejliczijad.com';
const VARS = {
  ESTIMATE_PRICING: JSON.stringify(PRICING),
  IP_HASH_SALT: 's'.repeat(32),
  RL_ESTIMATE: { limit: () => Promise.resolve({ success: true }) },
};

async function post(env: Record<string, unknown>, origin = SITE) {
  worker.env = env;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const { ALL } = await import('@/pages/api/estimate');
  const request = new Request('https://pr-1-lejliczijad.example.workers.dev/api/estimate', {
    method: 'POST',
    body: JSON.stringify({ type: 'promo-video', videos: 2, fastTrack: false }),
    headers: { 'Content-Type': 'application/json', Origin: origin },
  });
  return ALL({ request, locals: {} } as unknown as Parameters<typeof ALL>[0]);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('/api/estimate route', () => {
  it('answers when every value is set', async () => {
    const response = await post(VARS);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, estimate: { kind: 'range' } });
  });

  it('accepts only the site itself in production', async () => {
    const response = await post(VARS, 'https://pr-1-lejliczijad.example.workers.dev');
    expect(response.status).toBe(403);
  });

  it.each(Object.keys(VARS))('answers 503 without %s', async (name) => {
    const response = await post({ ...VARS, [name]: undefined });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, error: { code: 'internal_error' } });
  });
});
