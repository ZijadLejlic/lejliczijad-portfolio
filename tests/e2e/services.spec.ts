import { expect, test } from '../fixtures/stable';

// Home Services section (P1.HOME.06): six rows, one h2, each linking to its card on /services.
const WIDTHS = [320, 375, 768, 1280, 1920] as const;

test.describe('Home services', () => {
  test('shows six services under one h2 and links each row to its anchor on /services', async ({
    page,
  }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'What I can build for you' });
    await expect(section.getByRole('heading', { level: 2 })).toHaveCount(1);
    await expect(section.locator('summary h3')).toHaveText([
      'Web application development',
      'Website development',
      'Promo videos',
      'Educational videos',
      'Search engine optimization',
      'AI integration',
    ]);
    await expect(section.locator('details a')).toHaveCount(6);
    await section.locator('[data-service="seo"] summary').click();
    await expect(section.locator('details[open]')).toHaveCount(1);
    await expect(section.locator('[data-service="seo"] a')).toBeVisible();
    await expect(section.locator('[data-service="seo"] a')).toHaveAttribute(
      'href',
      '/services#seo',
    );
  });

  test('is visible without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('summary').getByText('AI integration')).toBeVisible();
    await context.close();
  });

  for (const width of WIDTHS) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await page.locator('[data-services]').scrollIntoViewIfNeeded();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
