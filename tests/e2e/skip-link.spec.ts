import { NO_TAB_TO_LINKS, tabKey, tabReachesLinks } from '../fixtures/keyboard';
import { expect, test } from '../fixtures/stable';

// SkipLink (P1.DS.25) on the component gallery: first Tab reveals it, Enter lands on <main>.
const link = '.skip-link';

test.describe('SkipLink', () => {
  test('is the first Tab stop and becomes visible inside the viewport', async ({
    page,
    isMobile,
    browserName,
  }) => {
    test.skip(isMobile, 'Needs a hardware keyboard.');
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    await page.goto('/_dev/ui');
    const skip = page.locator(link);

    // Parked above the viewport until focused.
    expect((await skip.boundingBox())?.y ?? 0).toBeLessThan(0);

    await page.keyboard.press(tabKey(browserName));
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport({ ratio: 1 });
    await expect(skip).toHaveText('Skip to main content');
  });

  test('Enter moves focus to <main> and scrolls past the navigation', async ({
    page,
    isMobile,
    browserName,
  }) => {
    test.skip(isMobile, 'Needs a hardware keyboard.');
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    await page.goto('/_dev/ui');

    await page.keyboard.press(tabKey(browserName));
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/#main-content$/);
    await expect(page.locator('main')).toBeFocused();

    // The next Tab starts inside <main>, not back in the chrome before it.
    await page.keyboard.press(tabKey(browserName));
    expect(await page.evaluate(() => document.activeElement?.closest('main') !== null)).toBe(true);
  });

  test('hides again when focus leaves it', async ({ page, isMobile, browserName }) => {
    test.skip(isMobile, 'Needs a hardware keyboard.');
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    await page.goto('/_dev/ui');
    const skip = page.locator(link);

    await page.keyboard.press(tabKey(browserName));
    await expect(skip).toBeInViewport({ ratio: 1 });
    await page.keyboard.press(tabKey(browserName));
    await expect(skip).not.toBeFocused();
    await expect(skip).not.toBeInViewport();
  });

  test('has no accessibility name problems: it is one link with text', async ({ page }) => {
    await page.goto('/_dev/ui');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toHaveCount(1);
    await expect(page.locator('main')).toHaveAttribute('id', 'main-content');
    await expect(page.locator('main')).toHaveAttribute('tabindex', '-1');
  });
});
