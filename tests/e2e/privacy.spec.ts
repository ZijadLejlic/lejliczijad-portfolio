import { site } from '@/data/site';
import { PRIVACY_PROCESSORS } from '@/layouts/legal';

import { expect, test } from '../fixtures/stable';

// P1.LEGAL.01: /privacy renders the policy with its date, names every processor, is reachable from
// the footer and the contact form, and never scrolls sideways.
test.describe('privacy policy', () => {
  test('renders the heading, date and every processor', async ({ page }) => {
    await page.goto('/privacy');
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Privacy Policy');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
      'Privacy Policy',
    );
    await expect(main.locator('[data-legal-updated] time')).toHaveAttribute(
      'datetime',
      /^\d{4}-\d{2}-\d{2}$/,
    );
    await expect(main.getByRole('heading', { level: 2, name: 'Your rights' })).toBeVisible();
    for (const processor of PRIVACY_PROCESSORS) {
      await expect(main.locator(`[data-processor="${processor.id}"] a`)).toHaveAttribute(
        'href',
        processor.policyUrl,
      );
    }
    await expect(main.getByRole('link', { name: site.email }).first()).toHaveAttribute(
      'href',
      `mailto:${site.email}`,
    );
  });

  test('is linked from the footer and the contact form', async ({ page }) => {
    await page.goto('/contact');
    await expect(
      page.getByRole('navigation', { name: 'Legal' }).getByRole('link', { name: 'Privacy' }),
    ).toHaveAttribute('href', '/privacy');
    await expect(page.locator('form a[href="/privacy"]')).toHaveCount(1);
  });

  for (const width of [320, 375, 768, 1280]) {
    test(`does not scroll sideways at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/privacy');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }
});
