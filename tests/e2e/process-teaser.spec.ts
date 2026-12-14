import { expect, test } from '../fixtures/stable';

// Home Process teaser (P1.HOME.09): five steps under one h2; no link while /process is missing.
const WIDTHS = [320, 375, 768, 1280, 1920] as const;

test.describe('Home process teaser', () => {
  test('shows five steps under one h2 and links nowhere while /process is missing', async ({
    page,
  }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'How we work together' });
    await expect(section.getByRole('heading', { level: 2 })).toHaveCount(1);
    await expect(section.getByRole('heading', { level: 3 })).toHaveText([
      'Discovery call',
      'Proposal & estimate',
      'Design',
      'Development',
      'Launch & support',
    ]);
    await expect(section.getByRole('link')).toHaveCount(0);
  });

  for (const width of WIDTHS) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await page.locator('[data-process-steps]').scrollIntoViewIfNeeded();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
