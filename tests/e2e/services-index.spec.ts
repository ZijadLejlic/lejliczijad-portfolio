import { expect, test } from '../fixtures/stable';

// Services overview (P2.SRV.01): six cards with anchors, the Home links land on them, no overflow.
test.describe('services overview', () => {
  test('shows h1, six service cards and the CTA', async ({ page }) => {
    await page.goto('/services');
    await expect(page.locator('main h1')).toHaveText('Services');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Services');
    await expect(page.locator('[data-service]')).toHaveCount(6);
    await expect(page.locator('#seo')).toContainText('Search engine optimization');
    await expect(page.getByRole('link', { name: 'Book a call' }).first()).toBeVisible();
  });

  test('Home card links jump to the matching card', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('[data-service="seo"] a');
    await expect(link).toHaveAttribute('href', '/services#seo');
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
