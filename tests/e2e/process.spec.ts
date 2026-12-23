import { expect, test } from '../fixtures/stable';

// Process page (P2.PAGES.01): timeline links to six phase sections, no overflow.
test.describe('process', () => {
  test('shows one h1, six linked phases and the final CTA', async ({ page }) => {
    await page.goto('/process');
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Process');
    const timeline = page.getByRole('navigation', { name: 'Project phases' });
    await expect(timeline.getByRole('link')).toHaveCount(6);
    await timeline.getByRole('link', { name: 'Development' }).click();
    await expect(page.locator('h2#development')).toBeInViewport();
    await expect(page.locator('main dl')).toHaveCount(6);
    await expect(page.getByRole('heading', { name: 'Let’s build something' })).toBeVisible();
  });

  for (const width of [320, 768, 1024, 1280]) {
    test(`keeps each term card title on whole words at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/process');
      // A word broken across lines makes a title taller than one line per word.
      const broken = await page.locator('.term h3').evaluateAll(
        (titles) =>
          titles.filter((title) => {
            const words = (title.textContent ?? '').trim().split(/\s+/).length;
            const lineHeight = parseFloat(getComputedStyle(title).lineHeight);
            return Math.round(title.clientHeight / lineHeight) > words;
          }).length,
      );
      expect(broken).toBe(0);
    });
  }

  for (const width of [320, 375, 768, 1024, 1280, 1920]) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/process');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
