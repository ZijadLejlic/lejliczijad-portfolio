import { readFileSync } from 'node:fs';

import type { APIContext, MiddlewareNext } from 'astro';
import { describe, expect, it } from 'vitest';

import { onRequest } from '@/middleware';
import {
  API_CONTENT_SECURITY_POLICY,
  SECURITY_HEADERS,
  WORKER_HEADERS,
  withSecurityHeaders,
} from '@/server/security-headers';

// Header lines of one path block in public/_headers (indented `Name: value` lines under the path).
function headersBlock(file: string, path: string): Record<string, string> {
  const lines = file.split(/\r?\n/);
  const start = lines.indexOf(path);
  if (start === -1) throw new Error(`${path} not found in public/_headers`);
  const headers: Record<string, string> = {};
  for (const line of lines.slice(start + 1)) {
    const match = /^\s+([\w-]+):\s*(.+)$/.exec(line);
    if (!match?.[1] || !match[2]) break;
    headers[match[1]] = match[2].trim();
  }
  return headers;
}

const headersFile = readFileSync(new URL('../../../public/_headers', import.meta.url), 'utf8');

describe('security headers (P3.SEC.01)', () => {
  it('public/_headers sends the same set to every static asset as the Worker', () => {
    expect(headersBlock(headersFile, '/*')).toStrictEqual(SECURITY_HEADERS);
  });

  it('follows tech.md §13.2, with HSTS preload left for P3.SEC.04', () => {
    expect(SECURITY_HEADERS['Strict-Transport-Security']).toBe(
      'max-age=31536000; includeSubDomains',
    );
  });

  // Pinned here because the equality test above still passes when both copies change together.
  it('pins the framing, sniffing, referrer, permissions and isolation headers (P3.SEC.05)', () => {
    expect(SECURITY_HEADERS).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy':
        'camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(self), gyroscope=(self)',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-site',
    });
  });

  it('gives Worker responses a CSP that allows nothing and cannot be framed', () => {
    expect(WORKER_HEADERS['Content-Security-Policy']).toBe(API_CONTENT_SECURITY_POLICY);
    expect(API_CONTENT_SECURITY_POLICY).toBe("default-src 'none'; frame-ancestors 'none'");
  });
});

describe('withSecurityHeaders', () => {
  it('adds every Worker header and keeps status, body and existing headers', async () => {
    const original = new Response('{"ok":true}', {
      status: 201,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });

    const secured = withSecurityHeaders(original);

    expect(secured.status).toBe(201);
    expect(await secured.text()).toBe('{"ok":true}');
    expect(secured.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    for (const [name, value] of Object.entries(WORKER_HEADERS)) {
      expect(secured.headers.get(name), name).toBe(value);
    }
  });

  it('does not overwrite a header the endpoint set itself', () => {
    const original = new Response(null, { headers: { 'Referrer-Policy': 'no-referrer' } });

    expect(withSecurityHeaders(original).headers.get('Referrer-Policy')).toBe('no-referrer');
  });

  it('works on responses with immutable headers', () => {
    const redirect = Response.redirect('https://lejliczijad.com/', 302);

    const secured = withSecurityHeaders(redirect);

    expect(secured.status).toBe(302);
    expect(secured.headers.get('Location')).toBe('https://lejliczijad.com/');
    expect(secured.headers.get('X-Frame-Options')).toBe('DENY');
  });
});

describe('middleware', () => {
  const next: MiddlewareNext = () => Promise.resolve(new Response('body'));

  // Only the field the middleware reads; the rest of APIContext is irrelevant here.
  function context(isPrerendered: boolean): APIContext {
    return { isPrerendered } as APIContext;
  }

  it('adds the headers to on-demand (Worker) responses', async () => {
    const response = (await onRequest(context(false), next)) as Response;

    expect(response.headers.get('Content-Security-Policy')).toBe(API_CONTENT_SECURITY_POLICY);
  });

  it('leaves prerendered pages alone; public/_headers covers them', async () => {
    const response = (await onRequest(context(true), next)) as Response;

    expect(response.headers.has('Content-Security-Policy')).toBe(false);
    expect(response.headers.has('X-Frame-Options')).toBe(false);
  });
});
