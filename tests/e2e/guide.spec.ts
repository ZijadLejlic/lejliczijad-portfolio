import { expect, test, type Page } from '@playwright/test';

import { stubTurnstile } from '../fixtures/turnstile';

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

// The form shows only once its script runs. On a phone it sits above the contents, so it has to hold
// its place until then, or everything below jumps (Lighthouse measured a CLS of 0.16).
test('keeps the contents in place while the form script loads', async ({ page }) => {
  const contentsTop = async (target: Page): Promise<number> => {
    await target.goto(PATH);
    await target.evaluate(() => document.fonts.ready);
    return target
      .getByRole('heading', { name: 'What is inside', exact: true })
      .evaluate((heading) => heading.getBoundingClientRect().top + window.scrollY);
  };

  await stubTurnstile(page);
  const ready = await contentsTop(page);
  await expect(page.getByRole('form', { name: 'Get the guide' })).toBeVisible();

  await page.route('**/*', (route) =>
    route.request().resourceType() === 'script' ? route.abort() : route.fallback(),
  );
  const loading = await contentsTop(page);
  await expect(page.getByRole('button', { name: 'Email me the guide' })).toBeHidden();
  expect(Math.abs(ready - loading)).toBeLessThanOrEqual(1);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('offers an email link in place of the form, with no gap', async ({ page }) => {
    await page.goto(PATH);
    // Playwright's text and role queries skip <noscript>, so the line is found by its class.
    await expect(page.locator('.guide-form__noscript')).toBeVisible();
    await expect(page.locator('form[data-guide-form]')).toHaveCSS('display', 'none');
  });
});
