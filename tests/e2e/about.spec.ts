import { expect, test } from '../fixtures/stable';

// About page (P1.ABOUT.02): content blocks, portrait size, hidden video block, no overflow.
const PORTRAIT_MAX_PX = 400;

test.describe('about', () => {
  test('shows the story, stack, timeline and the call to action', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('About');
    for (const name of [
      'Story',
      'How I work',
      'Stack',
      'Timeline',
      'Working with me from abroad',
      'Have a project in mind?',
    ]) {
      await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
    }
    await expect(page.locator('main').getByRole('link', { name: 'Book a call' })).toHaveAttribute(
      'href',
      '/contact',
    );
  });

  test('asks for a project once: the footer leaves its call to action out', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByRole('heading', { name: 'Have a project in mind?' })).toHaveCount(1);
  });

  test('hides the video block while the intro video does not exist', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('#video-title')).toHaveCount(0);
  });

  test('is the current page in the primary navigation', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/about');
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
  });

  for (const width of [320, 375, 768, 1024, 1280, 1920, 2560]) {
    test(`fits at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/about');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const portrait = await page.getByRole('img', { name: /^Zijad Lejlić/ }).boundingBox();
      expect(portrait?.width).toBeLessThanOrEqual(PORTRAIT_MAX_PX);
      expect(portrait?.width).toBeCloseTo(portrait?.height ?? 0, 0);
    });
  }
});
