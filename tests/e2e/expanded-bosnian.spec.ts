import { expect, test } from '../fixtures/stable';

const paths = [
  '/about',
  '/process',
  '/estimate',
  '/services/web-app-development',
  '/services/website-development',
  '/services/promo-videos',
  '/services/educational-videos',
  '/services/seo',
];
for (const path of paths) {
  test(`localized route, SEO and switch: ${path}`, async ({ page }) => {
    const response = await page.goto('/bs' + path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'bs');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://lejliczijad.com/bs' + path,
    );
    for (const language of ['en', 'bs', 'x-default']) {
      await expect(page.locator(`link[rel="alternate"][hreflang="${language}"]`)).toHaveAttribute(
        'href',
        'https://lejliczijad.com' + (language === 'bs' ? '/bs' : '') + path,
      );
    }
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'bs_BA');
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'English' }),
    ).toHaveAttribute('href', path);
    for (const width of [375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 850 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
    }
  });
}
test('Bosnian service routes to localized estimate and returns a localized mocked result', async ({
  page,
}) => {
  await page.goto('/bs/services/web-app-development');
  const link = page.locator('a[href="/bs/estimate#type=web-app"]').first();
  await expect(link).toBeVisible();
  await page.route('**/api/estimate', (route) =>
    route.fulfill({
      json: {
        ok: true,
        estimate: { kind: 'range', priceLow: 3000, priceHigh: 4500, weeksLow: 2, weeksHigh: 4 },
      },
    }),
  );
  await link.click();
  await expect(page).toHaveURL(/\/bs\/estimate#type=web-app/);
  await page.goto('/bs/estimate#type=web-app&step=result');
  await expect(page.getByRole('heading', { name: 'Vaša procjena' })).toBeVisible();
  await expect(page.getByText('3.000 € – 4.500 €')).toBeVisible();
  await expect(page.locator('[data-estimate-cta]')).toHaveAttribute(
    'href',
    '/bs/contact#project-consultation',
  );
});
test('no JavaScript still exposes a localized contact link', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/bs/estimate');
  await expect(page.locator('noscript a')).toHaveAttribute('href', '/bs/contact');
  await context.close();
});
