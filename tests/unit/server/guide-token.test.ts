import { createHash, createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  createGuideToken,
  GUIDE_TOKEN_TTL_S,
  guideDownloadUrl,
  verifyGuideToken,
} from '@/server/guide-token';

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

describe('verifyGuideToken', () => {
  const HASH = 'a'.repeat(16);
  const NOW_S = Math.floor(NOW.getTime() / 1000);
  /** Correctly signed token with any payload: only someone with the secret could make one. */
  const sign = (payload: unknown) => {
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const encoded = Buffer.from(text).toString('base64url');
    return `${encoded}.${createHmac('sha256', SECRET).update(encoded).digest('base64url')}`;
  };

  it('accepts a fresh token until the last second of the seventh day', async () => {
    const token = await createGuideToken('ada@example.com', SECRET, NOW);
    const after = (seconds: number) => new Date((NOW_S + seconds) * 1000);
    expect(await verifyGuideToken(token, SECRET, NOW)).toBe(true);
    expect(await verifyGuideToken(token, SECRET, after(GUIDE_TOKEN_TTL_S - 1))).toBe(true);
    expect(await verifyGuideToken(token, SECRET, after(GUIDE_TOKEN_TTL_S))).toBe(false);
  });

  it('refuses a token signed with another secret', async () => {
    const token = await createGuideToken('ada@example.com', 'x'.repeat(44), NOW);
    expect(await verifyGuideToken(token, SECRET, NOW)).toBe(false);
  });

  it('accepts the signed payload that the refusals below vary', async () => {
    expect(await verifyGuideToken(sign({ v: 1, e: HASH, exp: NOW_S + 60 }), SECRET, NOW)).toBe(
      true,
    );
  });

  it.each([
    ['an expiry over 7 days ahead', { v: 1, e: HASH, exp: NOW_S + GUIDE_TOKEN_TTL_S + 1 }],
    ['another version', { v: 2, e: HASH, exp: NOW_S + 60 }],
    ['no expiry', { v: 1, e: HASH }],
    ['an expiry that is text', { v: 1, e: HASH, exp: String(NOW_S + 60) }],
    ['a fractional expiry', { v: 1, e: HASH, exp: NOW_S + 60.5 }],
    ['no email hash', { v: 1, exp: NOW_S + 60 }],
    ['a raw email', { v: 1, e: 'ada@example.com', exp: NOW_S + 60 }],
    ['null', null],
    ['text that is not JSON', 'not json'],
  ])('refuses a signed payload with %s', async (_label, payload) => {
    expect(await verifyGuideToken(sign(payload), SECRET, NOW)).toBe(false);
  });

  it.each(['', '.', 'a', 'a.b', 'a.b.c', `a.${'A'.repeat(43)}`, `a b.${'A'.repeat(43)}`])(
    'refuses the malformed token "%s"',
    async (token) => {
      expect(await verifyGuideToken(token, SECRET, NOW)).toBe(false);
    },
  );

  it('accepts only the spelling of the signature that was sent', async () => {
    const token = await createGuideToken('ada@example.com', SECRET, NOW);
    const bytes = Buffer.from(token.split('.')[1] ?? '', 'base64url');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    // The last character has 2 unused bits, so these all decode to the same signature bytes.
    const spellings = [...alphabet]
      .map((char) => `${token.slice(0, -1)}${char}`)
      .filter((other) => Buffer.from(other.split('.')[1] ?? '', 'base64url').equals(bytes));
    expect(spellings).toHaveLength(4);
    const accepted = [];
    for (const other of spellings) {
      if (await verifyGuideToken(other, SECRET, NOW)) accepted.push(other);
    }
    expect(accepted).toEqual([token]);
  });

  it('refuses to check with a missing or short secret', async () => {
    await expect(verifyGuideToken('a.b', '', NOW)).rejects.toThrow(RangeError);
  });
});

describe('guideDownloadUrl', () => {
  it('always points at the production host', () => {
    expect(guideDownloadUrl('a.b')).toBe('https://lejliczijad.com/api/guide/download?token=a.b');
  });
});
