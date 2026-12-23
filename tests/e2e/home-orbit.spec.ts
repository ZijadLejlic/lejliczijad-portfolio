import { expect, test } from '../fixtures/stable';

test('keeps the desktop orbit clear of the header and the copy', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const face = await page.locator('.hero__face').boundingBox();
  const header = await page.locator('header').first().boundingBox();
  const row = await page.locator('.hero__row').boundingBox();
  if (!face || !header || !row) throw new Error('Missing hero layout');
  expect(face.y).toBeGreaterThanOrEqual(header.y + header.height);
  expect(face.y + face.height).toBeLessThanOrEqual(row.y);
});

test('changes the preview and progress on keyboard activation', async ({ page }) => {
  await page.goto('/');
  const projects = page.locator('[data-selected-work] h3 a');
  await projects.nth(1).focus();
  await expect(page.locator('[data-orbit="work"] img').nth(1)).toHaveCSS('opacity', '1');
  const steps = page.locator('[data-process-steps] button');
  await steps.last().focus();
  await page.keyboard.press('Enter');
  await expect(steps.last()).toHaveAttribute('aria-current', 'step');
  await expect(
    page
      .getByText('We go live together, and I stay available to fix and improve afterward.')
      .first(),
  ).toBeVisible();
});
