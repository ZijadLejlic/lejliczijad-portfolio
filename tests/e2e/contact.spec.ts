import { site } from '@/data/site';

import { NO_TAB_TO_LINKS, tabKey, tabReachesLinks } from '../fixtures/keyboard';
import { expect, test } from '../fixtures/stable';

// P1.CONT.01: /contact shows the two call types, email, reply time, availability and local time,
// is reachable by keyboard, loads nothing from Cal.com, and never scrolls sideways.
test.describe('contact page', () => {
  test('renders the heading, breadcrumbs and both call types', async ({ page }) => {
    await page.goto('/contact');
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { level: 1 })).toHaveText(
      "Let's talk about your project",
    );
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Contact');
    await expect(main.getByRole('article', { name: 'Intro call' })).toContainText('15 min');
    await expect(main.getByRole('article', { name: 'Project consultation' })).toContainText(
      '45 min',
    );
    await expect(main.getByRole('link', { name: /Book an intro call/ })).toHaveAttribute(
      'href',
      site.cal.intro,
    );
    await expect(main.getByRole('link', { name: /Book a consultation/ })).toHaveAttribute(
      'href',
      site.cal.consultation,
    );
  });

  test('shows email, reply time, availability and the live clock', async ({ page }) => {
    await page.goto('/contact');
    const main = page.getByRole('main');

    await expect(main.getByRole('link', { name: site.email })).toHaveAttribute(
      'href',
      `mailto:${site.email}`,
    );
    await expect(main).toContainText('I reply within 24h on business days.');
    await expect(main).toContainText('Available for new projects');
    await expect(main.locator('[data-local-clock]')).toBeVisible();
    await expect(main.locator('[data-local-time]')).toHaveText(/^\d{2}:\d{2}$/);
  });

  test('sends no request to Cal.com before a click', async ({ page }) => {
    const calRequests: string[] = [];
    page.on('request', (request) => {
      if (/(^|\.)cal\.com$/.test(new URL(request.url()).hostname)) calRequests.push(request.url());
    });
    await page.goto('/contact');
    await page.waitForLoadState('networkidle');
    expect(calRequests).toEqual([]);
  });

  test('reaches the booking links by keyboard', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile, 'No keyboard on touch devices.');
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    await page.goto('/contact');
    const target = page.getByRole('link', { name: /Book an intro call/ });
    const tab = tabKey(browserName);
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press(tab);
      if (await target.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(target).toBeFocused();
  });

  test('does not scroll sideways on narrow and wide screens', async ({ page }) => {
    for (const width of [320, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/contact');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
});
