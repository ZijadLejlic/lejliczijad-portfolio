import { expect, test } from '../fixtures/stable';

const ENTRY = '/lab/face-scan-explained';
const entryUrl = /\/lab\/face-scan-explained(?:\?|$)/;

test('the hero exposes the face story without competing with the main actions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const hero = page.locator('.hero');
  const link = hero.getByRole('link', { name: 'How I built this' });
  await expect(link).toHaveAttribute('href', ENTRY);
  await expect(link).toHaveAttribute('title', 'From a 3D scan to a point cloud');
  await expect(link).toBeInViewport({ ratio: 1 });
  await expect(hero.getByRole('link', { name: 'View work' })).toBeInViewport({ ratio: 1 });
  await expect(hero.getByRole('link', { name: 'Book a call' })).toBeInViewport({ ratio: 1 });
  const restingColor = await link.evaluate((element) => getComputedStyle(element).color);
  await link.hover();
  await expect(link).not.toHaveCSS('color', restingColor);
  await page.mouse.move(0, 0);
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(entryUrl);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Face scan explained');
});

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('the localized link is tappable and identifies the English destination', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/bs');
    const hero = page.locator('.hero');
    const link = hero.getByRole('link', { name: 'Kako sam ovo napravio (EN)' });
    await expect(link).toHaveAttribute('href', ENTRY);
    await expect(link).toHaveAttribute('hreflang', 'en');
    await expect(link).toBeInViewport({ ratio: 1 });
    const layout = await hero.evaluate((element) => {
      const story = element.querySelector('.hero__face-story')?.getBoundingClientRect();
      const actions = element.querySelector('.hero__actions')?.getBoundingClientRect();
      return {
        separate: !!story && !!actions && story.bottom <= actions.top,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(layout.separate).toBe(true);
    expect(layout.overflow).toBeLessThanOrEqual(0);
    await link.tap();
    await expect(page).toHaveURL(entryUrl);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the face story links Home, the experiment and the About stack', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'How I built this' }).click();
    await expect(page).toHaveURL(entryUrl);
    await page.getByRole('link', { name: 'other tools I build with' }).click();
    await expect(page).toHaveURL(/\/about#stack-title$/);
    const stack = page.locator('section[aria-labelledby="stack-title"]');
    await expect(stack.getByRole('link', { name: 'Face scan explained' })).toHaveAttribute(
      'href',
      ENTRY,
    );
    await stack.getByRole('link', { name: 'Face scan explained' }).click();
    await expect(page).toHaveURL(entryUrl);
  });
});
