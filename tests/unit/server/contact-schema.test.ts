import { describe, expect, it } from 'vitest';

import { CONTACT_LIMITS, contactSchema, type ContactInput } from '@/server/schemas/contact';
import {
  hasUnsafeLineChars,
  hasUnsafeTextChars,
  normalizeLine,
  normalizeMultiline,
} from '@/server/schemas/normalize';

// Contact form schema and text normalization (tech.md §9.1 step 6, §9.2; P1.CONT.06).
const VALID: ContactInput = {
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

function parse(patch: Record<string, unknown>) {
  return contactSchema.safeParse({ ...VALID, ...patch });
}

function failingFields(patch: Record<string, unknown>): string[] {
  const result = parse(patch);
  expect(result.success).toBe(false);
  return [...new Set(result.error?.issues.map((issue) => String(issue.path[0])) ?? [])];
}

describe('normalizeLine', () => {
  it('trims and collapses whitespace runs', () => {
    expect(normalizeLine('  Ada \t  Lovelace  ')).toBe('Ada Lovelace');
  });

  it('composes to NFC', () => {
    // "c" + combining acute (NFD) becomes the single code point "ć".
    const decomposed = 'Lejlić';
    expect(normalizeLine(decomposed)).toBe('Lejlić');
    expect(normalizeLine(decomposed)).toHaveLength(6);
  });

  it('removes zero-width characters and the BOM', () => {
    expect(normalizeLine('\uFEFFA\u200Bd\u2060a')).toBe('Ada');
  });

  it('keeps ZWJ so emoji sequences survive', () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    expect(normalizeMultiline(`Hi ${family}`)).toBe(`Hi ${family}`);
  });
});

describe('normalizeMultiline', () => {
  it('folds CRLF and CR to LF and keeps paragraphs', () => {
    expect(normalizeMultiline('  one\r\ntwo\rthree\n\nfour  ')).toBe('one\ntwo\nthree\n\nfour');
  });
});

describe('unsafe characters', () => {
  it.each([
    '\n',
    '\r',
    '\u0000',
    '\u001B',
    '\u007F',
    '\u0085',
    '\u2028',
    '\u2029',
    '\u202E',
    '\u2066',
  ])('flags %j in a one-line field', (char) => {
    expect(hasUnsafeLineChars(`a${char}b`)).toBe(true);
  });

  it('keeps TAB and LF in a message but flags other controls and bidi overrides', () => {
    expect(hasUnsafeTextChars('a\tb\nc')).toBe(false);
    for (const char of ['\u0000', '\u0007', '\u001B', '\u009B', '\u202D', '\u2069']) {
      expect(hasUnsafeTextChars(`a${char}b`)).toBe(true);
    }
  });
});

describe('contactSchema: valid input', () => {
  it('accepts a minimal valid form and normalizes it', () => {
    const result = parse({
      name: '  Ada   Lovelace ',
      email: '  Ada@Example.COM ',
      message: '  Hello,\r\nI need a booking system.  ',
      company: '   ',
    });
    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      message: 'Hello,\nI need a booking system.',
    });
    expect(result.data?.company).toBeUndefined();
  });

  it('accepts every optional field', () => {
    const result = parse({ company: 'Avicena d.o.o.', timeline: '1-3-months' });
    expect(result.success).toBe(true);
  });

  it('keeps non-Latin names intact (only NFC changes them)', () => {
    const result = parse({ name: 'Zijad Lejlić', company: 'Ölgaß GmbH' });
    expect(result.data?.name).toBe('Zijad Lejlić');
    expect(result.data?.company).toBe('Ölgaß GmbH');
  });

  it('accepts a filled honeypot, so step 7 can drop it silently', () => {
    expect(parse({ website: 'https://spam.example' }).success).toBe(true);
  });
});

describe('contactSchema: strictness and types', () => {
  it('refuses unknown keys', () => {
    expect(parse({ isAdmin: true }).success).toBe(false);
  });

  it.each([
    ['name', 42],
    ['name', ['Ada']],
    ['email', { address: 'a@b.co' }],
    ['message', null],
    ['consent', 'true'],
    ['consent', false],
    ['elapsedMs', '12000'],
    ['elapsedMs', 1.5],
    ['elapsedMs', -1],
    ['elapsedMs', Number.MAX_SAFE_INTEGER],
    ['projectType', 'Web App'],
    ['budget', '1000000'],
    ['timeline', 'yesterday'],
    ['turnstileToken', ''],
  ])('refuses %s = %j', (field, value) => {
    expect(failingFields({ [field]: value })).toEqual([field]);
  });

  it.each([
    'name',
    'email',
    'projectType',
    'budget',
    'message',
    'consent',
    'website',
    'elapsedMs',
    'turnstileToken',
  ])('requires %s', (field) => {
    const input = Object.fromEntries(Object.entries(VALID).filter(([key]) => key !== field));
    expect(contactSchema.safeParse(input).success).toBe(false);
  });
});

describe('contactSchema: lengths are checked after normalization', () => {
  const L = CONTACT_LIMITS;

  it.each([
    ['name', L.nameMin, L.nameMax],
    ['message', L.messageMin, L.messageMax],
  ])('%s accepts %i–%i characters', (field, min, max) => {
    expect(parse({ [field]: 'a'.repeat(min) }).success).toBe(true);
    expect(parse({ [field]: 'a'.repeat(max) }).success).toBe(true);
    expect(failingFields({ [field]: 'a'.repeat(min - 1) })).toEqual([field]);
    expect(failingFields({ [field]: 'a'.repeat(max + 1) })).toEqual([field]);
  });

  it('counts the trimmed name, so padding cannot pass the minimum', () => {
    expect(failingFields({ name: '   a   ' })).toEqual(['name']);
    expect(failingFields({ name: '\u200B\u200B' })).toEqual(['name']);
  });

  it.each([
    ['soft hyphens', '\u00AD'],
    ['Hangul fillers', '\u3164'],
    ['direction marks', '\u200E'],
    ['joiners', '\u200D'],
    ['blank Braille patterns', '\u2800'],
    ['tag characters', '\u{E0041}'],
  ])('refuses a name or message made only of %s', (_label, char) => {
    const text = char.repeat(CONTACT_LIMITS.messageMin);
    expect(failingFields({ name: text })).toEqual(['name']);
    expect(failingFields({ message: text })).toEqual(['message']);
  });

  it('keeps names and emoji that use joiners', () => {
    expect(parse({ name: 'Ada 👩‍💻' }).data?.name).toBe('Ada 👩‍💻');
    expect(parse({ name: 'می‌خواهم' }).success).toBe(true);
  });

  it('refuses half of a surrogate pair', () => {
    expect(failingFields({ name: 'Ada\uD800' })).toEqual(['name']);
    expect(failingFields({ message: 'Hello there, I need a website.\uDFFF' })).toEqual(['message']);
  });

  it('counts an NFD name as its NFC length', () => {
    // 100 × "ć" in NFD is 200 code units, but 100 after NFC.
    expect(parse({ name: 'ć'.repeat(L.nameMax) }).success).toBe(true);
  });

  it('limits company, email, honeypot and token length', () => {
    expect(failingFields({ company: 'a'.repeat(L.companyMax + 1) })).toEqual(['company']);
    expect(failingFields({ email: `${'a'.repeat(L.emailMax)}@x.co` })).toEqual(['email']);
    expect(failingFields({ website: 'a'.repeat(L.honeypotMax + 1) })).toEqual(['website']);
    expect(failingFields({ turnstileToken: 'a'.repeat(L.turnstileTokenMax + 1) })).toEqual([
      'turnstileToken',
    ]);
  });
});

describe('contactSchema: malicious input', () => {
  it.each([
    ['CRLF header injection', 'Ada\r\nBcc: victim@example.com'],
    ['bare LF', 'Ada\nSubject: hi'],
    ['NUL byte', 'Ada\u0000Lovelace'],
    ['escape sequence', 'Ada\u001B[31m'],
    ['line separator', 'Ada\u2028Lovelace'],
    ['RTL override', 'Ada\u202Egpj.exe'],
  ])('refuses a name with %s', (_label, name) => {
    expect(failingFields({ name })).toEqual(['name']);
  });

  it('refuses CRLF injection in company', () => {
    expect(failingFields({ company: 'ACME\r\nX-Injected: 1' })).toEqual(['company']);
  });

  it.each([
    ['CRLF header', 'ada@example.com\r\nBcc: victim@example.com'],
    ['two at signs', 'ada@evil@example.com'],
    ['display name', 'Ada <ada@example.com>'],
    ['Cyrillic homoglyph', '\u0430da@example.com'],
    ['IDN domain', 'ada@m\u00FCnchen.de'],
    ['quoted local part', '"<script>"@example.com'],
    // eslint-disable-next-line no-script-url -- attack payload under test, never executed
    ['javascript URL', 'javascript:alert(1)'],
    ['comma list', 'ada@example.com,eve@example.com'],
  ])('refuses an email with %s', (_label, email) => {
    expect(failingFields({ email })).toEqual(['email']);
  });

  it('accepts an IDN domain in punycode', () => {
    expect(parse({ email: 'ada@xn--mnchen-3ya.de' }).success).toBe(true);
  });

  it.each([
    '<script>alert(1)</script> please call me back',
    '"><img src=x onerror=alert(1)> about our new website',
    '<svg/onload=alert(1)> I would like a quote please',
    // eslint-disable-next-line no-script-url -- XSS polyglot under test, never executed
    'jaVasCript:/*-/*`/*\\`/*\'/*"/**/(/* */oNcliCk=alert() )//',
  ])('keeps an XSS payload as plain text in the message: %s', (message) => {
    // Validation never strips markup: escaping is the email template's job (P1.CONT.09), and the
    // text must reach Zijad exactly as typed.
    const result = parse({ message: message.padEnd(CONTACT_LIMITS.messageMin, '.') });
    expect(result.success).toBe(true);
    expect(result.data?.message.startsWith(message.trim())).toBe(true);
  });

  it.each([
    ['NUL byte', 'Hello\u0000 there, I need a website.'],
    ['bidi override', 'Hello \u202Ethere, I need a website.'],
    ['bell', 'Hello\u0007 there, I need a website.'],
  ])('refuses a message with %s', (_label, message) => {
    expect(failingFields({ message })).toEqual(['message']);
  });

  it('gives every field a message of its own, never a zod default', () => {
    const result = contactSchema.safeParse({});
    for (const issue of result.error?.issues ?? []) {
      expect(issue.message).not.toMatch(/^Invalid input/);
    }
  });

  it('never puts the submitted value in an error message', () => {
    const payload = '<script>alert(1)</script>';
    const result = parse({ name: `${payload}\r\n`, email: payload, budget: payload });
    for (const issue of result.error?.issues ?? []) {
      expect(issue.message).not.toContain('script');
    }
  });
});
