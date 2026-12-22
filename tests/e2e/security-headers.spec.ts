import { expect, test } from '@playwright/test';

import { SECURITY_HEADERS, WORKER_HEADERS } from '../../src/server/security-headers';

// P3.SEC.01: static assets carry the tech.md §13.2 headers from public/_headers, and Worker
// responses (/api/*) the same set plus a CSP that allows nothing. public/_headers is applied by
// the Workers assets handler, so it only exists in the built site (`astro preview` or a deploy),
// not in `astro dev`, which `pnpm test:e2e:fast` runs against.
const DEV_PORT = ':4321';

test.describe('security headers', () => {
  test.skip(
    ({ baseURL }) => Boolean(baseURL?.includes(DEV_PORT)),
    'public/_headers is applied by the built site, not by astro dev',
  );

  function expectSecurityHeaders(headers: Record<string, string>) {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(headers[name.toLowerCase()], name).toBe(value);
    }
  }

  for (const path of [
    '/',
    '/contact',
    '/favicon.svg',
    // These have their own _headers block, which must add to `/*`, not replace it (P3.SEC.05).
    '/robots.txt',
    '/.well-known/security.txt',
    '/this-page-does-not-exist',
    '/api/this-endpoint-does-not-exist',
  ]) {
    test(`static ${path} has every security header`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });

      expectSecurityHeaders(response.headers());
    });
  }

  test('hashed build assets keep every security header next to their cache rule', async ({
    request,
  }) => {
    const html = await (await request.get('/')).text();
    const asset = /\/_astro\/[^"'\s)]+\.(?:js|css)/.exec(html)?.[0];
    if (!asset) throw new Error('the home page links no /_astro/ script or stylesheet');

    const response = await request.get(asset);

    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('immutable');
    expectSecurityHeaders(response.headers());
  });

  test('Worker responses have every security header and the API CSP', async ({ request }) => {
    // A 200 from an endpoint and a 404 for a method it does not export. Neither needs a secret, so
    // this also runs without .dev.vars. An unknown /api/* path gets the prerendered 404 page, a
    // static asset, which the static loop above covers.
    const responses = [await request.get('/api/health'), await request.post('/api/health')];

    for (const response of responses) {
      const headers = response.headers();
      for (const [name, value] of Object.entries(WORKER_HEADERS)) {
        expect(headers[name.toLowerCase()], `${response.url()} ${name}`).toBe(value);
      }
    }
  });
});
