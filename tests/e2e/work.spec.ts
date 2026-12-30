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
    await expect(main.locator('.project-card__meta')).toHaveText([
      'Clinic appointments and patient records',
      'Online reservations',
      'Online shop information',
      'Portfolio and client inquiries',
      'Product promo video',
    ]);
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

    test('the filter bar stays hidden', async ({ page }) => {
      await page.goto(`${HARNESS}?type=app`);
      await expect(page.locator('[data-work-filter]')).toBeHidden();
      await expect(page.locator('[data-work-item]:visible')).toHaveCount(ORDER.length);
    });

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

// Filter tabs (P1.WORK.02). Clinic belongs to both web categories, booking is app-only,
// shop and studio are website-only, reel a video.
async function shownSlugs(page: Page): Promise<string[]> {
  return page
    .locator('[data-work-item]:visible')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-work-item') ?? ''));
}

async function typeParam(page: Page): Promise<string | null> {
  return new URL(page.url()).searchParams.get('type');
}

function tab(page: Page, name: string) {
  return page.getByRole('group', { name: 'Filter projects by type' }).getByRole('button', { name });
}

test.describe('work filter', () => {
  test('a tab shows only its type, presses itself and announces the count', async ({ page }) => {
    await page.goto(HARNESS);
    await expect(tab(page, 'All')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-work-filter] button')).toHaveText([
      'All',
      'Web apps',
      'Websites',
      'Videos',
    ]);
    await expect(tab(page, 'Web apps')).toHaveAttribute('aria-controls', 'work-list');

    await tab(page, 'Web apps').click();
    await expect(tab(page, 'Web apps')).toHaveAttribute('aria-pressed', 'true');
    await expect(tab(page, 'All')).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => shownSlugs(page)).toEqual(['demo-clinic', 'demo-booking']);
    await expect.poll(() => typeParam(page)).toBe('app');
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 2 web apps.',
    );

    await tab(page, 'Websites').click();
    await expect(tab(page, 'Websites')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => shownSlugs(page)).toEqual(['demo-clinic', 'demo-shop', 'demo-studio']);
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 3 websites.',
    );

    await tab(page, 'All').click();
    await expect.poll(() => shownSlugs(page)).toEqual(ORDER);
    await expect.poll(() => typeParam(page)).toBeNull();
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing all 5 projects.',
    );
  });

  test('a shared link opens with its filter applied', async ({ page }) => {
    await page.goto(`${HARNESS}?type=video`);
    await expect(tab(page, 'Videos')).toHaveAttribute('aria-pressed', 'true');
    expect(await shownSlugs(page)).toEqual(['demo-reel']);
  });

  test('a shared website link includes the combined project once', async ({ page }) => {
    await page.goto(`${HARNESS}?type=website`);
    await expect(tab(page, 'Websites')).toHaveAttribute('aria-pressed', 'true');
    expect(await shownSlugs(page)).toEqual(['demo-clinic', 'demo-shop', 'demo-studio']);
    await expect(page.locator('[data-work-item="demo-clinic"]')).toHaveCount(1);
  });

  test('published combined projects appear under both web categories', async ({ page }) => {
    const combined = ['avicena', 'karamujic-petrol', 'kp-bau', 'limont', 'rezervacija'];
    await page.goto('/work?type=app');
    await expect(tab(page, 'Web apps')).toHaveAttribute('aria-pressed', 'true');
    const apps = await shownSlugs(page);
    expect(apps).toEqual(expect.arrayContaining(combined));

    await tab(page, 'Websites').click();
    await expect(tab(page, 'Websites')).toHaveAttribute('aria-pressed', 'true');
    const websites = await shownSlugs(page);
    expect(websites).toEqual(expect.arrayContaining(combined));
    expect(new Set(websites).size).toBe(websites.length);

    await tab(page, 'Videos').click();
    await expect(tab(page, 'Videos')).toHaveAttribute('aria-pressed', 'true');
    const videos = await shownSlugs(page);
    expect(videos).toEqual(
      expect.arrayContaining([
        'avicena',
        'aligner',
        'aps-aluminium',
        'kp-bau',
        'limont',
        'rezervacija',
      ]),
    );
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      `Showing ${videos.length} projects with videos.`,
    );
  });

  test('an unknown type shows everything', async ({ page }) => {
    await page.goto(`${HARNESS}?type=nope`);
    await expect(tab(page, 'All')).toHaveAttribute('aria-pressed', 'true');
    expect(await shownSlugs(page)).toEqual(ORDER);
  });

  test('Back from another page returns to the same filter', async ({ page }) => {
    await page.goto(HARNESS);
    await expect(tab(page, 'All')).toBeVisible();
    const historyLength = await page.evaluate(() => history.length);

    await tab(page, 'Websites').click();
    await tab(page, 'Videos').click();
    await tab(page, 'Websites').click();
    await expect.poll(() => typeParam(page)).toBe('website');
    // The filter replaces the entry instead of adding one per press.
    expect(await page.evaluate(() => history.length)).toBe(historyLength);

    await page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Home' })
      .click();
    await expect(page).toHaveURL(/\/(\?|$)/);

    await page.goBack();
    await expect.poll(() => typeParam(page)).toBe('website');
    await expect(tab(page, 'Websites')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => shownSlugs(page)).toEqual(['demo-clinic', 'demo-shop', 'demo-studio']);
  });

  test('works from the keyboard', async ({ page }) => {
    await page.goto(HARNESS);
    await tab(page, 'Videos').focus();
    await page.keyboard.press('Enter');
    await expect(tab(page, 'Videos')).toHaveAttribute('aria-pressed', 'true');
    await expect(tab(page, 'Videos')).toBeFocused();
    await expect.poll(() => shownSlugs(page)).toEqual(['demo-reel']);
  });

  test.describe('with motion', () => {
    test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });

    test('the cards rearrange and leave no inline styles behind', async ({ page }) => {
      await page.goto(HARNESS);
      await expect(tab(page, 'All')).toBeVisible();
      await tab(page, 'Websites').click();
      await expect
        .poll(() => shownSlugs(page))
        .toEqual(['demo-clinic', 'demo-shop', 'demo-studio']);
      // The FLIP run ends within 500 ms; afterwards every card is at rest.
      await expect
        .poll(() =>
          page
            .locator('[data-work-item]')
            .evaluateAll((items) =>
              items.map((item) => (item as HTMLElement).style.cssText).filter(Boolean),
            ),
        )
        .toEqual([]);
      await tab(page, 'All').click();
      await expect.poll(() => shownSlugs(page)).toEqual(ORDER);
      await expect
        .poll(() =>
          page
            .locator('[data-work-item]')
            .evaluateAll((items) => items.map((item) => getComputedStyle(item).opacity)),
        )
        .toEqual(ORDER.map(() => '1'));
    });
  });
});
