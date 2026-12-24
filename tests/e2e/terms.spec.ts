import { site } from '@/data/site';

import { expect, test } from '../fixtures/stable';

// P1.LEGAL.03: /terms renders the terms with their date, links to the Privacy Policy and the
// Impressum, is reachable from the footer, and never scrolls sideways.
test.describe('terms of service', () => {
  test('renders the heading, date and key sections', async ({ page }) => {
    await page.goto('/terms');
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Terms of Service');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
      'Terms of Service',
    );
    await expect(main.locator('[data-legal-updated] time')).toHaveAttribute(
      'datetime',
      /^\d{4}-\d{2}-\d{2}$/,
    );
    await expect(main.getByRole('heading', { level: 2, name: 'Governing law' })).toBeVisible();
    await expect(main.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      '/privacy',
    );
    // No Impressum page yet (P1.LEGAL.02), so nothing may link to it.
    await expect(main.getByRole('link', { name: 'Impressum' })).toHaveCount(0);
    await expect(main.getByRole('link', { name: site.email }).first()).toHaveAttribute(
      'href',
      `mailto:${site.email}`,
    );
  });

  test('is linked from the footer', async ({ page }) => {
    await page.goto('/contact');
    await expect(
      page.getByRole('navigation', { name: 'Legal' }).getByRole('link', { name: 'Terms' }),
    ).toHaveAttribute('href', '/terms');
  });

  for (const width of [320, 375, 768, 1280]) {
    test(`does not scroll sideways at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/terms');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }
});
