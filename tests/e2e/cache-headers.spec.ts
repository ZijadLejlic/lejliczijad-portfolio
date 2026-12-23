import { expect, test } from '@playwright/test';

// P3.PERF.04 (tech.md §13.2): files under /_astro/ have a content hash in their name, so they are
// cached for a year. Everything else keeps its URL across deploys and must be revalidated, which is
// the Workers static assets default. Like the security headers, this only exists in the built site.
const DEV_PORT = ':4321';
const IMMUTABLE = 'public, max-age=31536000, immutable';
const REVALIDATE = 'public, max-age=0, must-revalidate';

test.describe('cache headers', () => {
  test.skip(
    ({ baseURL }) => Boolean(baseURL?.includes(DEV_PORT)),
    'cache headers come from the built site, not from astro dev',
  );

  for (const path of ['/', '/contact', '/work', '/this-page-does-not-exist']) {
    test(`page ${path} is revalidated`, async ({ request }) => {
      const response = await request.get(path);

      expect(response.headers()['cache-control']).toBe(REVALIDATE);
    });
  }

  test('hashed stylesheets, scripts and fonts are immutable', async ({ request }) => {
    const html = await (await request.get('/')).text();

    for (const extension of ['css', 'js', 'woff2']) {
      const asset = new RegExp(`/_astro/[^"'\\s)<>]+\\.${extension}`).exec(html)?.[0];
      if (!asset) throw new Error(`the home page links no /_astro/ .${extension} file`);

      const response = await request.get(asset);

      expect(response.status(), asset).toBe(200);
      expect(response.headers()['cache-control'], asset).toBe(IMMUTABLE);
    }
  });

  test('face.bin is immutable', async ({ page }) => {
    const faceBin = page.waitForResponse(/\/_astro\/face\.[\w-]+\.bin$/);
    await page.goto('/lab/face-scan-explained');
    await page.locator('[data-face-scan]').scrollIntoViewIfNeeded();

    const response = await faceBin;

    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe(IMMUTABLE);
  });
});
