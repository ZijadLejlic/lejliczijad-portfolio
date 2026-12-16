import { expect, test } from '@playwright/test';

// P2.BLOG.03: the feed exists, is XML, and every page advertises it.
test('rss.xml is a well-formed RSS 2.0 feed', async ({ request }) => {
  const response = await request.get('/rss.xml');
  expect(response.status()).toBe(200);
  // Dev serves our header; deployed static assets get `application/xml` from the .xml extension.
  expect(response.headers()['content-type']).toMatch(/^application\/(rss\+)?xml/);
  const xml = await response.text();
  expect(xml).toContain('<rss version="2.0"');
  expect(xml).toContain('<channel>');
});

test('pages link to the feed for discovery', async ({ page }) => {
  await page.goto('/');
  const href = await page
    .locator('link[rel="alternate"][type="application/rss+xml"]')
    .getAttribute('href');
  expect(href).toBe('/rss.xml');
});
