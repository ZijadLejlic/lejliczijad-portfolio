// Signed, expiring link to the cost guide PDF (tech.md §9.5, ADR-011, P2.LEAD.04). The token is
// `base64url(payload) + "." + base64url(HMAC-SHA256(secret, base64url(payload)))`. The signature
// covers the encoded payload, so the download route can check it before parsing anything.

import { site } from '@/data/site';

export const GUIDE_TOKEN_VERSION = 1;
export const GUIDE_LINK_DAYS = 7;
export const GUIDE_TOKEN_TTL_S = GUIDE_LINK_DAYS * 24 * 60 * 60;

/** Base64 of 32 random bytes is 44 characters (tech.md §9.7); anything shorter is a mistake. */
export const MIN_TOKEN_SECRET_LENGTH = 44;

/** Hex characters of the email hash kept in the token: enough to tell leads apart, not to read. */
const EMAIL_HASH_LENGTH = 16;

/** An encoded payload is about 63 characters; anything far longer is refused before any crypto. */
const TOKEN_FORMAT = /^([\w-]{1,128})\.([\w-]{43})$/u;

const PAYLOAD_EMAIL_HASH = /^[0-9a-f]{16}$/u;

export interface GuideTokenPayload {
  v: typeof GUIDE_TOKEN_VERSION;
  /** First 16 hex characters of `sha256(email)`; the address itself never goes into a URL. */
  e: string;
  /** Expiry, Unix seconds. */
  exp: number;
}

const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/u, '');
}

/** Throws on anything that is not base64url. */
function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function importKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage],
  );
}

async function emailHash(email: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(email)));
  return [...digest]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, EMAIL_HASH_LENGTH);
}

/** Token for one normalized email address, valid for 7 days from `now`. */
export async function createGuideToken(email: string, secret: string, now: Date): Promise<string> {
  // An empty or weak key would make every link forgeable, so this never signs with one.
  if (secret.length < MIN_TOKEN_SECRET_LENGTH) throw new RangeError('Token secret is too short');
  const payload: GuideTokenPayload = {
    v: GUIDE_TOKEN_VERSION,
    e: await emailHash(email),
    exp: Math.floor(now.getTime() / 1000) + GUIDE_TOKEN_TTL_S,
  };
  const encoded = base64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importKey(secret, 'sign');
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(encoded));
  return `${encoded}.${base64Url(new Uint8Array(signature))}`;
}

function isLivePayload(value: unknown, now: Date): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const { v, e, exp } = value as Partial<Record<keyof GuideTokenPayload, unknown>>;
  if (v !== GUIDE_TOKEN_VERSION || typeof e !== 'string' || !PAYLOAD_EMAIL_HASH.test(e)) {
    return false;
  }
  if (typeof exp !== 'number' || !Number.isInteger(exp)) return false;
  const secondsLeft = exp - Math.floor(now.getTime() / 1000);
  return secondsLeft > 0 && secondsLeft <= GUIDE_TOKEN_TTL_S;
}

/**
 * Whether the token was signed with `secret`, is unexpired and ends within 7 days. The signature
 * is checked first (`crypto.subtle.verify` compares in constant time), so nothing an attacker wrote
 * is ever parsed. It gives no reason for a refusal, and callers must not guess one.
 */
export async function verifyGuideToken(token: string, secret: string, now: Date): Promise<boolean> {
  if (secret.length < MIN_TOKEN_SECRET_LENGTH) throw new RangeError('Token secret is too short');
  const [, encoded, signature] = TOKEN_FORMAT.exec(token) ?? [];
  if (!encoded || !signature) return false;
  try {
    const signatureBytes = fromBase64Url(signature);
    // The last character of 32 encoded bytes has 2 unused bits, so four spellings decode to the
    // same signature. Only the one we wrote is accepted: one link, one token (P3.SEC.11).
    if (base64Url(signatureBytes) !== signature) return false;
    const key = await importKey(secret, 'verify');
    const signed = await crypto.subtle.verify('HMAC', key, signatureBytes, encoder.encode(encoded));
    if (!signed) return false;
    return isLivePayload(JSON.parse(new TextDecoder().decode(fromBase64Url(encoded))), now);
  } catch {
    return false;
  }
}

/** Always the production host, never one taken from the request. */
export function guideDownloadUrl(token: string): string {
  return `${site.url}/api/guide/download?token=${token}`;
}
