import { expect, test } from '../fixtures/stable';

// About page (P1.ABOUT.02): content blocks, portrait size, hidden video block, no overflow.
const PORTRAIT_MAX_PX = 352;
const PORTRAIT_RATIO = 4 / 5;

test.describe('about', () => {
  test('shows the story, stack, timeline and the call to action', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.locator('main h1')).toHaveText(
      'A developer with firsthand business experience',
    );
    await expect(
      page.getByRole('link', { name: 'See the Avicena management system' }),
    ).toHaveAttribute('href', '/work/avicena');
    await expect(page.locator('.story')).toContainText('Karamujić Petrol');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('About');
    for (const name of [
      'My story',
      'How I work',
      'Tools I build with',
      'Experience',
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

  test('provides working experience and profile links near the portrait', async ({ page }) => {
    await page.goto('/about');
    const intro = page.locator('.intro');
    await expect(intro.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/ZijadLejlic',
    );
    await expect(intro.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/zijad-lejlic-7563a728a',
    );
    const experience = intro.getByRole('link', { name: 'View experience' });
    await expect(experience).toHaveAttribute('href', '/about#timeline-title');
    await experience.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#timeline-title$/);
    await expect(page.locator('#timeline-title')).toBeVisible();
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
      expect(portrait?.width).toBeCloseTo((portrait?.height ?? 0) * PORTRAIT_RATIO, 0);
    });
  }
});
