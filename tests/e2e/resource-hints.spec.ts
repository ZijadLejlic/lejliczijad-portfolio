import { expect, test } from '../fixtures/stable';

// P3.PERF.05: the `Link` header Cloudflare turns into 103 Early Hints has to name exactly the
// fonts the page preloads. A different URL would download a font twice. public/_headers only
// applies to the built site, not to `astro dev`.
const DEV_PORT = ':4321';

test('the Link header matches the font preloads of the page', async ({ page, baseURL }) => {
  test.skip(Boolean(baseURL?.includes(DEV_PORT)), '_headers is not applied by astro dev');

  const response = await page.goto('/');
  const link = response?.headers()['link'] ?? '';
  const hinted = [...link.matchAll(/<([^>]+)>; rel=preload; as=font/g)].map((match) => match[1]);
  const preloaded = await page
    .locator('link[rel="preload"][as="font"]')
    .evaluateAll((links) => links.map((element) => element.getAttribute('href')));

  expect(preloaded.length).toBeGreaterThan(0);
  expect(hinted.sort()).toEqual(preloaded.sort());
});
