import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/stable';

// Work listing (P1.WORK.01). /_dev/work renders the listing from demo fixtures
// (tests/fixtures/work), listed there in a shuffled order; /work renders the real collection.
const HARNESS = '/_dev/work';
// Featured first (newest year first), then the rest by year: DEMO_WORK_ORDER in the fixture.
const ORDER = ['demo-clinic', 'demo-booking', 'demo-shop', 'demo-studio', 'demo-reel'];

async function listedSlugs(page: Page): Promise<string[]> {
  return page
    .locator('[data-work-item]')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-work-item') ?? ''));
}

async function overflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

test.describe('work listing', () => {
  test('shows every project, featured first and then by year', async ({ page }) => {
    await page.goto(HARNESS);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Work');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Work');

    expect(await listedSlugs(page)).toEqual(ORDER);
    // A real list of cards (role restored after list-style: none), one item per project.
    await expect(page.locator('[data-work-list]')).toHaveAttribute('role', 'list');
    await expect(page.locator('[data-work-list] > li')).toHaveCount(ORDER.length);
    await expect(main.getByRole('heading', { level: 2 })).toHaveCount(ORDER.length);

    // One link per card, to the case study; full case studies carry the highlighted mark.
    for (const slug of ORDER) {
      await expect(main.locator(`[data-work-item="${slug}"] a`)).toHaveAttribute(
        'href',
        `/work/${slug}`,
      );
    }
    await expect(main.getByText('Full case study', { exact: true })).toHaveCount(2);
  });

  test('the card is one keyboard stop on its title link', async ({ page }) => {
    await page.goto(HARNESS);
    await page.getByRole('link', { name: 'Demo Clinic: one place for every appointment' }).focus();
    await expect(
      page.getByRole('link', { name: 'Demo Clinic: one place for every appointment' }),
    ).toBeFocused();
  });

  for (const width of [320, 1280]) {
    test(`no horizontal scroll at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(HARNESS);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test('the real page renders the list or the empty state', async ({ page }) => {
    await page.goto('/work');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Work');
    const items = await page.locator('[data-work-item]').count();
    if (items === 0) {
      await expect(page.locator('[data-work-empty]')).toBeVisible();
      await expect(
        page.locator('[data-work-empty]').getByRole('link', { name: 'Book a call' }),
      ).toHaveAttribute('href', '/contact');
    } else {
      await expect(page.locator('[data-work-empty]')).toHaveCount(0);
    }
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('every project is visible', async ({ page }) => {
      await page.goto(HARNESS);
      const items = page.locator('[data-work-item]');
      await expect(items).toHaveCount(ORDER.length);
      for (const slug of ORDER) {
        await page.locator(`[data-work-item="${slug}"]`).scrollIntoViewIfNeeded();
        await expect(page.locator(`[data-work-item="${slug}"] h2`)).toBeVisible();
      }
    });
  });
});
