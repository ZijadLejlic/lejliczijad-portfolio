import { expect, test } from '../fixtures/stable';

// Home Testimonials (P1.HOME.08): the published quotes, between Services and Process.
test.describe('Home testimonials', () => {
  test('shows every testimonial with its original and translation', async ({ page }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'What changed for my clients' });
    const slides = section.locator('[data-testimonial-slide]');
    await expect(slides).toHaveCount(6);
    await expect(slides.locator('blockquote[lang="bs"]')).toHaveCount(6);
    await expect(slides.locator('blockquote[lang="en"]')).toHaveCount(6);
  });

  for (const width of [320, 1280]) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await page.locator('[data-testimonial-slider]').scrollIntoViewIfNeeded();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
