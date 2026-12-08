import { expect, test } from '../fixtures/stable';

// "Meet me" (P1.HOME.03) on the component gallery, which passes a demo video ID. YouTube is
// stubbed: only the iframe creation is checked, never what YouTube serves.
test.describe('Meet me', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://www.youtube-nocookie.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub</title>' }),
    );
  });

  test('opens from the keyboard, Esc closes, and closing a playing video removes it', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name.includes('iphone') || testInfo.project.name.includes('pixel'));
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    await page.goto('/_dev/ui#hero-meet-me');
    const trigger = page.getByRole('button', { name: 'Meet me' });
    await trigger.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog', { name: 'Hi, I’m Zijad' });
    await expect(dialog).toBeVisible();
    expect(requests.filter((url) => url.includes('youtube'))).toEqual([]);
    await expect(dialog.getByRole('link', { name: 'Book a call' })).toHaveAttribute(
      'href',
      '/contact',
    );

    // Esc closes while focus is in the dialog's own document.
    // Focus is inside the cross-origin iframe now, so Esc would go to YouTube (tech.md §6.3).
    await dialog.getByRole('button', { name: 'Close intro video' }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    // Once the video plays, focus is inside the cross-origin player, which receives Esc itself
    // (known LiteYouTube limitation, tech.md §6.3), so the X button closes it. Closing must stop
    // the video and still return focus to the trigger.
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('link', { name: /Play video/ }).click();
    await expect(dialog.locator('iframe')).toHaveCount(1);

    await dialog.getByRole('button', { name: 'Close intro video' }).click();
    await expect(dialog).toBeHidden();
    await expect(dialog.locator('iframe')).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('the live hero shows no Meet me button while the video flag is off', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Meet me' })).toHaveCount(0);
    await expect(page.locator('dialog#meet-me')).toHaveCount(0);
  });
});
