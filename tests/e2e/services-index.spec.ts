import { expect, test } from '../fixtures/stable';

// Services overview (P2.SRV.01): two main cards and four more, with anchors, Home links without a page land on them, no overflow.
test.describe('services overview', () => {
  test('shows h1, six service cards and the CTA', async ({ page }) => {
    await page.goto('/services');
    await expect(page.locator('main h1')).toHaveText('Services');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Services');
    await expect(page.locator('[data-service]')).toHaveCount(6);
    await expect(page.locator('[data-service-tier="main"]')).toHaveCount(2);
    await expect(page.locator('[data-service-tier="additional"]')).toHaveCount(4);
    await expect(page.locator('#web-app-development a[href="/work/avicena"]')).toBeVisible();
    await expect(page.locator('#web-app-development')).toContainText('From €6,000');
    await expect(page.locator('#website-development a[href="/work/promax-home"]')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Also available' })).toBeVisible();
    await expect(page.locator('#seo')).toContainText('Search engine optimization');
    await expect(page.getByRole('link', { name: 'Book a call' }).first()).toBeVisible();
  });

  test('links supported services to the matching calculator type', async ({ page }) => {
    await page.goto('/services');
    const links = page.locator('main [data-service] a[href^="/estimate#type="]');
    await expect(links).toHaveCount(2);
    await expect(
      page.locator('#seo a[href^="/estimate"], #ai-integration a[href^="/estimate"]'),
    ).toHaveCount(0);
    await expect(
      page.getByRole('region', { name: 'Let’s build something' }).getByRole('link'),
    ).toHaveCount(1);
    await page
      .locator('#web-app-development')
      .getByRole('link', { name: 'Get an estimate for web application development' })
      .click();
    await expect(page.getByRole('radio', { name: 'Custom web app (MVP)' })).toBeChecked();
  });

  test('Home card links open the service page', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('[data-service="promo-videos"] a');
    await expect(link).toHaveAttribute('href', '/services/promo-videos');
  });

  for (const width of [320, 375, 1280]) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/services');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
