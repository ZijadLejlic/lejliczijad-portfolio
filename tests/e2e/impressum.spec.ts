import { site } from '@/data/site';

import { expect, test } from '../fixtures/stable';

// P1.LEGAL.02: /impressum names who runs the site, with the city and email, and no street address
// or phone (Zijad, 2026-12-29).
test.describe('impressum', () => {
  test('shows the operator, the location and the contact email', async ({ page }) => {
    await page.goto('/impressum');
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Impressum');
    await expect(main).toContainText(site.name);
    await expect(main).toContainText('Brčko, Bosnia and Herzegovina');
    await expect(main.getByRole('link', { name: site.email })).toHaveAttribute(
      'href',
      `mailto:${site.email}`,
    );
    await expect(main.locator('a[href^="tel:"]')).toHaveCount(0);
  });

  test('is linked from the footer', async ({ page }) => {
    await page.goto('/contact');
    await expect(
      page.getByRole('navigation', { name: 'Legal' }).getByRole('link', { name: 'Impressum' }),
    ).toHaveAttribute('href', '/impressum');
  });
});
