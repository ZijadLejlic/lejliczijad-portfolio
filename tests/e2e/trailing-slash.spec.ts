import { expect, test } from '@playwright/test';

// P1.SEO.06: a URL with a trailing slash is permanently redirected to the canonical one without it
// (301, query kept), and the canonical URL itself is served with no redirect. The redirect is made
// by the Workers assets handler and public/_redirects, so it only exists in the built site
// (`astro preview` or a deploy), not in `astro dev`, which `pnpm test:e2e:fast` runs against.
const DEV_PORT = ':4321';

test.describe('trailing slash', () => {
  test.skip(
    ({ baseURL }) => Boolean(baseURL?.includes(DEV_PORT)),
    'redirects are produced by the built site, not by astro dev',
  );

  for (const [from, to] of [
    ['/contact/', '/contact'],
    ['/contact/?ref=home', '/contact?ref=home'],
    ['/work/avicena/', '/work/avicena'],
    ['/this-page-does-not-exist/', '/this-page-does-not-exist'],
  ] as const) {
    test(`${from} → 301 ${to}`, async ({ request }) => {
      const response = await request.get(from, { maxRedirects: 0 });

      expect(response.status()).toBe(301);
      expect(response.headers()['location']).toBe(to);
    });
  }

  test('canonical URLs are served directly, without a redirect', async ({ request }) => {
    for (const path of ['/', '/contact']) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(200);
    }
  });

  test('page canonical link has no trailing slash', async ({ page }) => {
    await page.goto('/contact/');

    expect(new URL(page.url()).pathname).toBe('/contact');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://lejliczijad.com/contact',
    );
  });
});
