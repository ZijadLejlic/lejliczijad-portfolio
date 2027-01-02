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
    // Plus the heading of the Videos section.
    await expect(main.getByRole('heading', { level: 2 })).toHaveCount(ORDER.length + 1);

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

  // The first thumbnail is the mobile LCP. If the preload and the <picture> ever disagree, the
  // browser downloads two files and the preload makes the page slower instead of faster.
  test('preloads exactly the first thumbnail it shows', async ({ page }) => {
    await page.goto(HARNESS);
    const preload = page.locator('head link[rel="preload"][as="image"]');
    const source = page
      .locator('[data-work-list] > li')
      .first()
      .locator('source[type="image/avif"]');
    await expect(preload).toHaveCount(1);
    await expect(preload).toHaveAttribute('type', 'image/avif');
    await expect(preload).toHaveAttribute(
      'imagesrcset',
      (await source.getAttribute('srcset')) ?? '',
    );
    await expect(preload).toHaveAttribute('imagesizes', (await source.getAttribute('sizes')) ?? '');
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

// Filter tabs (P1.WORK.02). Clinic belongs to both web categories; booking is app-only,
// shop and studio are websites, and reel is a video.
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
    await expect(tab(page, 'Web apps')).toHaveAttribute('aria-controls', 'work-list work-videos');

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
      'Showing all 5 projects and 2 videos.',
    );
  });

  test('the cards do not move when the tabs appear', async ({ page }) => {
    // Narrow enough for the tabs to take two rows.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(HARNESS);
    await expect(tab(page, 'All')).toBeVisible();
    const cardTop = () =>
      page
        .locator('[data-work-item]')
        .first()
        .evaluate((card) => card.getBoundingClientRect().top + window.scrollY);
    const after = await cardTop();
    const bar = page.locator('[data-work-filter]');
    await bar.evaluate((element) => element.removeAttribute('data-work-filter-ready'));
    await expect(bar).toBeHidden();
    expect(await cardTop()).toBe(after);
  });

  test('a shared link opens with its filter applied', async ({ page }) => {
    await page.goto(`${HARNESS}?type=video`);
    await expect(tab(page, 'Videos')).toHaveAttribute('aria-pressed', 'true');
    expect(await shownSlugs(page)).toEqual(['demo-reel']);
  });

  for (const locale of ['en', 'bs'] as const) {
    test(`published projects match both web categories and count uniquely (${locale})`, async ({
      page,
    }) => {
      const path = locale === 'en' ? '/work' : '/bs/work';
      const labels =
        locale === 'en'
          ? (['All', 'Web apps', 'Websites', 'Videos'] as const)
          : (['Sve', 'Web aplikacije', 'Web stranice', 'Videi'] as const);
      const [all, apps, websites, videos] = labels;
      const combined = ['avicena', 'karamujic-petrol', 'kp-bau', 'limont', 'rezervacija'].sort();
      const allProjects = [...combined, 'aligner', 'aps-aluminium', 'promax-home'].sort();
      const button = (name: string) =>
        page.locator('[data-work-filter]').getByRole('button', { name });
      const status = page.locator('[data-work-filter-status]');

      await page.goto(`${path}?type=app`);
      await expect(button(apps)).toHaveAttribute('aria-pressed', 'true');
      expect((await shownSlugs(page)).sort()).toEqual(combined);

      await button(websites).click();
      await expect(button(websites)).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(async () => (await shownSlugs(page)).sort()).toEqual(allProjects);
      await expect(status).toHaveText(
        locale === 'en' ? 'Showing 8 websites.' : 'Prikazano: 8 web stranica.',
      );

      await button(videos).click();
      await expect(button(videos)).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => shownSlugs(page)).toEqual([]);
      await expect(page.locator('[data-work-video]')).toHaveCount(10);
      await expect(page.locator('#work-videos')).toBeVisible();
      await expect(status).toHaveText(
        locale === 'en' ? 'Showing 10 videos.' : 'Prikazano: 10 videa.',
      );

      await button(all).click();
      await expect.poll(async () => (await shownSlugs(page)).sort()).toEqual(allProjects);
      await expect(status).toHaveText(
        locale === 'en'
          ? 'Showing all 8 projects and 10 videos.'
          : 'Prikazano sve: 8 projekata i 10 videa.',
      );

      await button(apps).click();
      await expect.poll(async () => (await shownSlugs(page)).sort()).toEqual(combined);
      await expect(status).toHaveText(
        locale === 'en' ? 'Showing 5 web apps.' : 'Prikazano: 5 web aplikacija.',
      );
    });
  }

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
    await page.goForward();
    await expect(page).toHaveURL(/\/(\?|$)/);
    await page.goBack();
    await expect(tab(page, 'Websites')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => shownSlugs(page)).toEqual(['demo-clinic', 'demo-shop', 'demo-studio']);
  });

  test('Videos shows the video cards with a link to their project', async ({ page }) => {
    await page.goto(HARNESS);
    const section = page.getByRole('region', { name: 'Videos' });
    await expect(section).toBeVisible();
    await tab(page, 'Web apps').click();
    await expect(section).toBeHidden();
    await tab(page, 'Videos').click();
    await expect(section).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 3 videos.',
    );

    const cards = section.locator('[data-work-video]');
    await expect(cards).toHaveCount(2);
    await expect(cards.first().getByRole('heading', { level: 3 })).toHaveText('Clinic promo');
    await expect(cards.first().getByRole('link')).toHaveAttribute('href', '/work/demo-clinic');
    // A video without a project has no link.
    await expect(cards.last()).toContainText('Demo Barber');
    await expect(cards.last().getByRole('link')).toHaveCount(0);
  });

  test('changing the filter pauses the video that plays', async ({ page }) => {
    await page.goto(HARNESS);
    // Playwright's Chromium has no H.264, so the calls are recorded instead of real playback.
    await page.evaluate(() => {
      const calls: string[] = [];
      Object.assign(window, { pauseCalls: calls });
      HTMLMediaElement.prototype.pause = function pause() {
        calls.push(this.getAttribute('src') ?? '');
      };
    });
    await page.getByRole('button', { name: 'Play video: Demo Barber, Barbershop promo' }).click();
    const paused = () =>
      page.evaluate(() => (window as unknown as { pauseCalls: string[] }).pauseCalls);
    expect(await paused()).not.toContain('/media/limont.mp4');
    await tab(page, 'Websites').click();
    expect(await paused()).toContain('/media/limont.mp4');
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
