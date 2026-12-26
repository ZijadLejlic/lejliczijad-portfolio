import { afterEach, describe, expect, it, vi } from 'vitest';

import { createGuideToken } from '@/server/guide-token';

// The route itself: which Worker env values it needs before it serves the PDF (P2.LEAD.05).
const worker = vi.hoisted(() => ({ env: {} as Record<string, unknown> }));
vi.mock('cloudflare:workers', () => ({
  get env() {
    return worker.env;
  },
}));

const SECRET = 'k'.repeat(44);
const VARS = {
  LEAD_TOKEN_SECRET: SECRET,
  IP_HASH_SALT: 's'.repeat(32),
  RL_DOWNLOAD: { limit: () => Promise.resolve({ success: true }) },
  GUIDES: {
    get: () => Promise.resolve({ body: new Blob(['%PDF']).stream(), size: 4 }),
    head: () => Promise.resolve({ size: 4 }),
  },
};

async function open(env: Record<string, unknown>) {
  worker.env = env;
  const { ALL } = await import('@/pages/api/guide/download');
  const token = await createGuideToken('ada@example.com', SECRET, new Date());
  const request = new Request(`https://lejliczijad.com/api/guide/download?token=${token}`);
  return ALL({ request, locals: {} } as unknown as Parameters<typeof ALL>[0]);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('/api/guide/download route', () => {
  it('serves the PDF when every value is set', async () => {
    const response = await open(VARS);
    expect(response.status).toBe(200);
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(await response.text()).toBe('%PDF');
  });

  it.each(Object.keys(VARS))('answers 503 without %s', async (name) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await open({ ...VARS, [name]: undefined });
    expect(response.status).toBe(503);
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(await response.json()).toMatchObject({ ok: false, error: { code: 'internal_error' } });
    expect(warn).toHaveBeenCalledOnce();
  });

  it('answers a generic 500 when storage throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const get = () => Promise.reject(new Error('internal bucket detail'));
    const response = await open({ ...VARS, GUIDES: { ...VARS.GUIDES, get } });
    expect(response.status).toBe(500);
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(await response.text()).not.toContain('bucket');
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/detail|token/u);
  });
});
