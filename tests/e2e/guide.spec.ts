import { expect, test } from '@playwright/test';

// /guide/web-app-cost (P2.LEAD.03): the page and its form. Sending is covered by tests/api/lead.test.ts.
const PATH = '/guide/web-app-cost';

test('shows the guide, its preview pages and the form', async ({ page }) => {
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'How Much Does a Custom Web App Cost in 2027?',
  );
  await expect(page.getByRole('img', { name: /guide/i })).toHaveCount(3);
  await expect(page.getByRole('form', { name: 'Get the guide' })).toBeVisible();
  await expect(page.getByText('That download link has expired')).toBeHidden();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('says so when the download link has expired', async ({ page }) => {
  await page.goto(`${PATH}?expired=1`);
  await expect(page.getByText('That download link has expired')).toBeVisible();
});

test('shows errors and focuses the first invalid field', async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole('button', { name: 'Email me the guide' }).click();
  await expect(page.getByLabel(/^Name/)).toBeFocused();
  await expect(page.getByLabel(/^Name/)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel(/^Email/)).toHaveAttribute('aria-invalid', 'true');
});
