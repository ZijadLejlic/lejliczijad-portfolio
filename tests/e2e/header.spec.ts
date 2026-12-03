import { expect, test } from '../fixtures/stable';

// Header (P1.LAY.03) on the Home page, which uses BaseLayout without overriding the header slot.
// The axe pass for every page is P1.QA.03 (needs @axe-core/playwright).
const header = 'header.site-header';
const WIDTHS = [1024, 1280, 1920] as const;

test.describe('Header', () => {
  test('is the page banner with the wordmark, primary nav and CTA', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Zijad Lejlić, home' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav.getByRole('link')).toHaveText([
      'Work',
      'Services',
      'About',
      'Process',
      'Blog',
    ]);
    await expect(page.locator(header).getByRole('link', { name: 'Book a call' })).toHaveAttribute(
      'href',
      '/contact',
    );
  });

  test('shows the availability badge from 1280 px and hides it below', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.locator(`${header} .site-header__badge`)).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(page.locator(`${header} .site-header__badge`)).toBeHidden();
  });

  test('swaps the link list for the menu toggle below 1024 px (menu: mobile-menu.spec.ts)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/');
    await expect(page.locator(`${header} .site-header__nav`)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
    await expect(page.locator(header).getByRole('link', { name: 'Book a call' })).toBeVisible();
  });

  for (const width of [320, 375, 768, ...WIDTHS]) {
    test(`stays inside the margins at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');

      const overflow = await page.evaluate(() => {
        const root = document.documentElement;
        const viewport = root.clientWidth;
        const outside = [...document.querySelectorAll('.site-header *')]
          .filter((el) => el.getClientRects().length > 0)
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.right > viewport + 0.5 || box.left < -0.5;
          })
          .map((el) => el.className || el.tagName);
        return { scrollWidth: root.scrollWidth, viewport, outside };
      });
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.viewport);
      expect(overflow.outside).toEqual([]);
    });
  }

  test('Tab order after the skip link is wordmark, nav links, CTA', async ({
    page,
    isMobile,
    browserName,
  }) => {
    test.skip(isMobile, 'Needs a hardware keyboard.');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';

    const order: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press(tab);
      order.push(
        await page.evaluate(
          () => (document.activeElement as HTMLElement).textContent?.trim() ?? '',
        ),
      );
    }
    expect(order.slice(0, 8)).toEqual([
      'Skip to main content',
      'Zijad Lejlić',
      'Work',
      'Services',
      'About',
      'Process',
      'Blog',
      'Book a call',
    ]);
  });

  test('the current link keeps its underline drawn', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    // No nav link is current on Home, so check the rule through an explicit aria-current.
    await page.evaluate(() => {
      document
        .querySelector('.site-header__list a[href="/work"]')
        ?.setAttribute('aria-current', 'page');
    });
    const label = page.locator('.site-header__list a[href="/work"] .link__label');
    // background-size transitions (link.css), so wait for it to settle.
    await expect
      .poll(() => label.evaluate((el) => getComputedStyle(el).backgroundSize.startsWith('100%')))
      .toBe(true);
  });
});
