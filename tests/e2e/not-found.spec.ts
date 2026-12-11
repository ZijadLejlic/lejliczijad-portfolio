import { expect, test } from '../fixtures/stable';

// P1.LAY.11: unknown paths get the 404 page with a real 404 status and noindex.
test.describe('404 page', () => {
  test('unknown path renders the page with status 404 and noindex', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');

    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("This page doesn't exist");
    await expect(page).toHaveTitle(/Page not found/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });

  test('offers links to home, work and contact', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    const main = page.getByRole('main');

    await expect(main.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    await expect(main.getByRole('link', { name: 'View work' })).toHaveAttribute('href', '/work');
    await expect(main.getByRole('link', { name: 'Book a call' })).toHaveAttribute(
      'href',
      '/contact',
    );
  });

  // P1.FX.20: without live FX (here `?fx=off`) the glyph anchor keeps its own "404" text; it is
  // decorative, so assistive tech skips it.
  test('shows a plain 404 behind the particles, hidden from assistive tech', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    const digits = page.locator('[data-fx-glyphs]');

    await expect(digits).toHaveAttribute('aria-hidden', 'true');
    await expect(digits).toHaveText('404');
    await expect(digits).toHaveAttribute('data-fx-glyphs', '');
    await expect(digits.locator('> *')).toHaveCSS('opacity', '1');
  });

  test('does not scroll sideways on narrow and wide screens', async ({ page }) => {
    for (const width of [320, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/this-page-does-not-exist');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
});
