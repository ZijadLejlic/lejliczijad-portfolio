// "Book a call" (P5.UP.03): one click on any of the buttons opens the 15-minute booking calendar on
// the current page. Cal.com is stubbed; without JavaScript the button stays a link to /contact.
import { expect, test } from '@playwright/test';

import { site } from '../../src/data/site';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\/cal\.com\//, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub</title>' }),
  );
});

for (const path of ['/', '/about', '/services/web-app-development']) {
  test(`opens the intro calendar on ${path}, and Escape returns focus`, async ({ page }) => {
    await page.goto(path);
    const trigger = page.locator('main').getByRole('link', { name: 'Book a call' }).first();
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Book a call' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('iframe')).toHaveAttribute('src', /intro-15\?.*theme=dark/);
    await expect(dialog.getByRole('link', { name: /Open on Cal\.com/ })).toHaveAttribute(
      'href',
      site.cal.intro,
    );
    expect(new URL(page.url()).pathname).toBe(path);
    // Only the calendar frame scrolls, never the dialog around it.
    expect(
      await dialog.locator('.modal__body').evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeLessThanOrEqual(1);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
}

test('from the mobile menu, closes the menu and returns focus to its toggle', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Open menu' });
  await toggle.click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await menu.getByRole('link', { name: 'Book a call' }).click();

  const dialog = page.getByRole('dialog', { name: 'Book a call' });
  await expect(dialog).toBeVisible();
  await expect(menu).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(toggle).toBeFocused();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the button leads to Contact', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('main').getByRole('link', { name: 'Book a call' })).toHaveAttribute(
      'href',
      '/contact',
    );
  });
});
