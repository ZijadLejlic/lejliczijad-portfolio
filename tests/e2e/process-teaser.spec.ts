import { expect, test } from '../fixtures/stable';

// Home Process teaser (P1.HOME.09): five steps under one h2; a link to /process.
const WIDTHS = [320, 375, 768, 1280, 1920] as const;

test.describe('Home process teaser', () => {
  test('shows five steps under one h2 and links to /process', async ({ page }) => {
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
    await expect(section.getByRole('link')).toHaveAttribute('href', '/process');
  });

  test('opens a step right under it on a phone, without more scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto('/');
    const section = page.getByRole('region', { name: 'How we work together' });
    const first = section.getByRole('button', { name: 'Discovery call' });
    const last = section.getByRole('button', { name: 'Launch & support' });
    const text = section.locator('#process-step-5');
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(section.locator('.step-summary')).toBeHidden();
    await expect(text).toBeHidden();

    // The worst case: the step is the last thing on the screen.
    await last.evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await last.click();
    await expect(last).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await expect(section.locator('#process-step-1')).toBeHidden();
    await expect(text).toBeInViewport({ ratio: 1 });
    const [button, description] = [await last.boundingBox(), await text.boundingBox()];
    if (!button || !description) throw new Error('Missing step layout');
    expect(description.y - (button.y + button.height)).toBeLessThan(40);
    expect(description.y).toBeGreaterThanOrEqual(button.y + button.height);

    await last.click();
    await expect(text).toBeHidden();
  });

  test('switches between the accordion and the summary with the width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    const steps = page.locator('[data-process-steps] button');
    await steps.nth(2).click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator('.step-summary')).toBeVisible();
    await expect(page.locator('#process-step-3')).toBeHidden();
    await expect(steps.nth(2)).not.toHaveAttribute('aria-expanded');
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.locator('.step-summary')).toBeHidden();
    await expect(page.locator('[data-process-steps] [aria-expanded="true"]')).toHaveCount(1);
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
