import { expect, test } from '../fixtures/stable';

test.describe('Home About teaser', () => {
  for (const width of [375, 1280]) {
    test(`shows the real portrait and profile links at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const section = page.getByRole('region', { name: 'Meet the developer behind the work' });
      await expect(section).toContainText('patient records');
      // The clinic job is explained on /about only.
      await expect(section).not.toContainText('Avicena');
      await expect(section.getByRole('img', { name: /^Zijad Lejlić/ })).toHaveAttribute(
        'loading',
        'lazy',
      );
      await expect(section.getByRole('link', { name: 'More about me' })).toHaveAttribute(
        'href',
        '/about',
      );
      await expect(section.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
        'href',
        'https://github.com/ZijadLejlic',
      );
      await expect(section.getByRole('link', { name: 'View experience' })).toHaveAttribute(
        'href',
        '/about#timeline-title',
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    });
  }

  test('navigates to experience without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    try {
      const page = await context.newPage();
      await page.goto('/?fx=off');
      await page
        .getByRole('region', { name: 'Meet the developer behind the work' })
        .getByRole('link', { name: 'View experience' })
        .click();
      await expect(page).toHaveURL(/\/about#timeline-title$/);
      await expect(page.locator('#timeline-title')).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
