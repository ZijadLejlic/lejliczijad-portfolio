import { createHash, createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { createGuideToken, GUIDE_TOKEN_TTL_S, guideDownloadUrl } from '@/server/guide-token';

const SECRET = 'k'.repeat(44);
const NOW = new Date('2027-01-10T12:00:00.900Z');

const decode = (part = '') =>
  JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;

describe('createGuideToken', () => {
  it('holds only the version, a shortened email hash and an expiry 7 days ahead', async () => {
    const [payload] = (await createGuideToken('ada@example.com', SECRET, NOW)).split('.');
    expect(decode(payload)).toStrictEqual({
      v: 1,
      e: createHash('sha256').update('ada@example.com').digest('hex').slice(0, 16),
      exp: Math.floor(NOW.getTime() / 1000) + 7 * 24 * 60 * 60,
    });
    expect(GUIDE_TOKEN_TTL_S).toBe(604_800);
  });

  it('signs the encoded payload with HMAC-SHA256 (checked against Node crypto)', async () => {
    const [payload = '', signature] = (
      await createGuideToken('ada@example.com', SECRET, NOW)
    ).split('.');
    const expected = createHmac('sha256', SECRET).update(payload).digest('base64url');
    expect(signature).toBe(expected);
  });

  it('gives another signature for another secret', async () => {
    const a = await createGuideToken('ada@example.com', SECRET, NOW);
    const b = await createGuideToken('ada@example.com', 'x'.repeat(44), NOW);
    expect(a.split('.')[0]).toBe(b.split('.')[0]);
    expect(a.split('.')[1]).not.toBe(b.split('.')[1]);
  });

  it('is URL-safe without encoding, for many different payloads', async () => {
    for (let i = 0; i < 50; i++) {
      const token = await createGuideToken(`user${i}@example.com`, SECRET, NOW);
      expect(token).toMatch(/^[\w-]+\.[\w-]{43}$/u);
      expect(new URL(guideDownloadUrl(token)).searchParams.get('token')).toBe(token);
    }
  });

  it.each(['', 'k'.repeat(43)])(
    'refuses to sign with a missing or short secret',
    async (secret) => {
      await expect(createGuideToken('ada@example.com', secret, NOW)).rejects.toThrow(RangeError);
    },
  );
});

describe('guideDownloadUrl', () => {
  it('always points at the production host', () => {
    expect(guideDownloadUrl('a.b')).toBe('https://lejliczijad.com/api/guide/download?token=a.b');
  });
});
