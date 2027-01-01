import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  EXPIRED_LINK_PATH,
  GUIDE_FILE,
  handleGuideDownload,
  isGuideBucket,
  type GuideBucket,
  type GuideDownloadOptions,
} from '@/server/guide-download';
import { createGuideToken } from '@/server/guide-token';
import type { LogEvent } from '@/server/log';
import { isRateLimiter } from '@/server/ratelimit';

// GET /api/guide/download (tech.md §9.5, P2.LEAD.05) inside workerd, with a real local R2 bucket.
const SITE = 'https://lejliczijad.com';
const SECRET = 'k'.repeat(44);
const NOW = new Date('2027-01-10T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;
const PDF = '%PDF-1.4 test guide';

interface WritableBucket extends GuideBucket {
  put(key: string, value: string): Promise<unknown>;
}

function realBucket(): WritableBucket {
  if (!isGuideBucket(env.GUIDES) || !('put' in env.GUIDES)) throw new Error('GUIDES must be bound');
  return env.GUIDES as WritableBucket;
}

function setup(patch: Partial<GuideDownloadOptions> = {}) {
  const events: LogEvent[] = [];
  const keys: string[] = [];
  const bucket = realBucket();
  const options: GuideDownloadOptions = {
    rateLimit: {
      perMinute: { limit: () => Promise.resolve({ success: true }) },
      salt: 's'.repeat(32),
    },
    tokenSecret: SECRET,
    bucket: {
      get: (key) => {
        keys.push(key);
        return bucket.get(key);
      },
      head: (key) => {
        keys.push(key);
        return bucket.head(key);
      },
    },
    log: (entry) => events.push(entry),
    now: () => NOW,
    ...patch,
  };
  const open = (query: string, init: RequestInit = {}) =>
    handleGuideDownload(new Request(`${SITE}/api/guide/download${query}`, init), options);
  return { open, keys, events };
}

const validToken = (at = NOW) => createGuideToken('ada@example.com', SECRET, at);

beforeAll(async () => {
  await realBucket().put(GUIDE_FILE, PDF);
  await realBucket().put('secret.txt', 'not for visitors');
});

describe('GET /api/guide/download: valid link', () => {
  it('streams the PDF as a private attachment', async () => {
    const { open, events } = setup();
    const response = await open(`?token=${await validToken()}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/pdf');
    expect(response.headers.get('Content-Length')).toBe(String(PDF.length));
    expect(response.headers.get('Content-Disposition')).toBe(
      'attachment; filename="web-app-cost-guide-2027.pdf"',
    );
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.text()).toBe(PDF);
    expect(events).toEqual([]);
  });

  it('answers HEAD with the same headers and no body', async () => {
    const response = await setup().open(`?token=${await validToken()}`, { method: 'HEAD' });
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Length')).toBe(String(PDF.length));
    expect(await response.text()).toBe('');
  });

  it('never lets a parameter choose the file', async () => {
    const { open, keys } = setup();
    const query = `?token=${await validToken()}&key=secret.txt&file=secret.txt`;
    expect(await (await open(query)).text()).toBe(PDF);
    expect(keys).toEqual([GUIDE_FILE]);
  });
});

describe('GET /api/guide/download: refused link', () => {
  it('gives every bad token the same redirect, without storage access or logs', async () => {
    const token = await validToken();
    const [payload = '', signature = ''] = token.split('.');
    const flip = (value: string) => (value.startsWith('A') ? 'B' : 'A') + value.slice(1);
    const queries = {
      missing: '',
      empty: '?token=',
      'not a token': '?token=abc',
      'too long': `?token=${'a'.repeat(5000)}.${signature}`,
      'changed payload': `?token=${flip(payload)}.${signature}`,
      'changed signature': `?token=${payload}.${flip(signature)}`,
      'other secret': `?token=${await createGuideToken('ada@example.com', 'x'.repeat(44), NOW)}`,
      expired: `?token=${await validToken(new Date(NOW.getTime() - 7 * DAY_MS))}`,
      'other target': `?token=abc&expired=https://evil.example&next=//evil.example`,
    };
    for (const [label, query] of Object.entries(queries)) {
      const { open, keys, events } = setup();
      const response = await open(query);
      expect(response.status, label).toBe(303);
      expect([...response.headers], label).toEqual([
        ['cache-control', 'no-store'],
        ['location', EXPIRED_LINK_PATH],
      ]);
      expect(await response.text(), label).toBe('');
      expect(keys, label).toEqual([]);
      expect(events, label).toEqual([]);
    }
  });
});

describe('GET /api/guide/download: protection and failures', () => {
  it.each(['POST', 'PUT', 'DELETE', 'OPTIONS'])('refuses %s', async (method) => {
    const response = await setup().open(`?token=${await validToken()}`, { method });
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET, HEAD');
  });

  it('answers the eleventh request in a minute with 429 (real binding)', async () => {
    if (!isRateLimiter(env.RL_DOWNLOAD)) throw new Error('RL_DOWNLOAD must be bound');
    const { open, keys } = setup({
      rateLimit: { perMinute: env.RL_DOWNLOAD, salt: 's'.repeat(32) },
    });
    const init = { headers: { 'CF-Connecting-IP': '198.51.100.41' } };
    // Bad tokens count too, so the limit also slows down guessing.
    for (let i = 0; i < 10; i++) expect((await open('?token=abc', init)).status).toBe(303);
    const response = await open(`?token=${await validToken()}`, init);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(keys).toEqual([]);
  });

  const LIMITER = { limit: () => Promise.resolve({ success: true }) };
  const EMPTY: GuideBucket = {
    get: () => Promise.resolve(null),
    head: () => Promise.resolve(null),
  };
  it.each<[string, Partial<GuideDownloadOptions>, string]>([
    ['the bucket is not bound', { bucket: undefined }, 'guide_link'],
    ['the token secret is short', { tokenSecret: 'k'.repeat(43) }, 'guide_link'],
    ['the PDF is not uploaded', { bucket: EMPTY }, 'guide_file'],
    [
      'the limiter is not bound',
      { rateLimit: { perMinute: undefined, salt: 's'.repeat(32) } },
      'rate_limit',
    ],
    ['the IP salt is missing', { rateLimit: { perMinute: LIMITER, salt: '' } }, 'rate_limit'],
  ])('answers 503 and logs no token when %s', async (_label, patch, step) => {
    const { open, events } = setup(patch);
    const token = await validToken();
    const response = await open(`?token=${token}`);
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain(token);
    expect(events).toEqual([{ event: 'misconfigured', endpoint: 'guide-download', step }]);
  });
});
