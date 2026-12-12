import { describe, expect, it, vi } from 'vitest';

import {
  TURNSTILE_RESPONSE_FIELD,
  TURNSTILE_SCRIPT_URL,
  checkSiteKey,
  isTestSiteKey,
  isTurnstileApi,
  widgetOptions,
} from '@/components/sections/turnstile';
import { CONTACT_ACTION } from '@/server/contact';
import { CONTACT_TURNSTILE_ACTION } from '@/server/schemas/contact';

const TEST_KEYS = [
  '1x00000000000000000000AA',
  '2x00000000000000000000AB',
  '1x00000000000000000000BB',
  '3x00000000000000000000FF',
];
const REAL_KEY = '0x4AAAAAAABkMYinukE8nzY';

describe('Turnstile site key', () => {
  it('recognizes Cloudflare testing keys and nothing else', () => {
    for (const key of TEST_KEYS) expect(isTestSiteKey(key)).toBe(true);
    expect(isTestSiteKey(REAL_KEY)).toBe(false);
    expect(isTestSiteKey('1x00000000000000000000AAx')).toBe(false);
  });

  it('accepts a real key everywhere and a testing key outside production', () => {
    expect(checkSiteKey(REAL_KEY, true)).toBe(REAL_KEY);
    expect(checkSiteKey(` ${REAL_KEY} `, false)).toBe(REAL_KEY);
    expect(checkSiteKey(TEST_KEYS[0], false)).toBe(TEST_KEYS[0]);
  });

  it('fails the build on a missing, malformed or production testing key', () => {
    expect(() => checkSiteKey(undefined, false)).toThrow(/missing or malformed/);
    expect(() => checkSiteKey('', false)).toThrow(/missing or malformed/);
    expect(() => checkSiteKey('not a key', false)).toThrow(/missing or malformed/);
    expect(() => checkSiteKey('0x<script>', false)).toThrow(/missing or malformed/);
    expect(() => checkSiteKey(TEST_KEYS[0], true)).toThrow(/testing key/);
  });
});

describe('Turnstile widget options', () => {
  it('loads api.js from Cloudflare with explicit rendering', () => {
    const url = new URL(TURNSTILE_SCRIPT_URL);
    expect(url.origin).toBe('https://challenges.cloudflare.com');
    expect(url.pathname).toBe('/turnstile/v0/api.js');
    expect(url.searchParams.get('render')).toBe('explicit');
    expect(url.searchParams.get('onload')).toMatch(/^[A-Za-z]\w*$/);
  });

  it('renders dark, flexible, with the action the server checks', () => {
    const handlers = { onToken: vi.fn(), onExpired: vi.fn(), onError: vi.fn() };
    const options = widgetOptions(REAL_KEY, handlers);
    expect(options).toMatchObject({
      sitekey: REAL_KEY,
      action: 'contact',
      theme: 'dark',
      size: 'flexible',
      'response-field-name': TURNSTILE_RESPONSE_FIELD,
      'refresh-expired': 'auto',
    });
    // One constant for the widget and the server (siteverify rejects any other action).
    expect(options.action).toBe(CONTACT_TURNSTILE_ACTION);
    expect(CONTACT_ACTION).toBe(CONTACT_TURNSTILE_ACTION);
    // Turnstile's own rule for action: up to 32 of [a-z0-9_-].
    expect(options.action).toMatch(/^[a-z0-9_-]{1,32}$/i);

    options.callback('token');
    options['expired-callback']();
    options['error-callback']('110200');
    expect(handlers.onToken).toHaveBeenCalledWith('token');
    expect(handlers.onExpired).toHaveBeenCalledOnce();
    expect(handlers.onError).toHaveBeenCalledWith('110200');
  });

  it('reads the token from the input name the form already uses', () => {
    expect(TURNSTILE_RESPONSE_FIELD).toBe('cf-turnstile-response');
  });

  it('accepts only an object with render, reset and remove', () => {
    const fn = (): void => undefined;
    expect(isTurnstileApi({ render: fn, reset: fn, remove: fn })).toBe(true);
    expect(isTurnstileApi({ render: fn, reset: fn })).toBe(false);
    expect(isTurnstileApi(undefined)).toBe(false);
    expect(isTurnstileApi('turnstile')).toBe(false);
  });
});
