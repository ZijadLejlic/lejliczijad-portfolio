import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/stable';

// Click events (P1.ANL.03). The real Umami script is not loaded outside production, so each test
// installs a recorder as `window.umami` before the page runs; the site must call it with the event
// and properties from prd.md §6.10, and nothing else (no personal data).
interface Recorded {
  event: string;
  data?: Record<string, unknown>;
}

async function recordEvents(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const events: Recorded[] = [];
    (window as unknown as { __events: Recorded[] }).__events = events;
    (window as unknown as { umami: unknown }).umami = {
      track: (event: string, data?: Record<string, unknown>) => events.push({ event, data }),
    };
  });
}

const events = (page: Page): Promise<Recorded[]> =>
  page.evaluate(() => (window as unknown as { __events: Recorded[] }).__events);

test.describe('analytics events', () => {
  test.beforeEach(async ({ page }) => {
    await recordEvents(page);
    // Never leave the site: Cal.com links open a new tab, which is stubbed shut.
    await page.route('https://cal.com/**', (route) => route.abort());
    await page.route('https://www.youtube-nocookie.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub</title>' }),
    );
  });

  test('Book a call in the footer reports its location, once per click', async ({ page }) => {
    await page.goto('/contact');
    await page
      .locator('footer')
      .getByRole('link', { name: 'Book a call' })
      .click({ noWaitAfter: true });
    expect(await events(page)).toEqual([
      { event: 'cal_booking_opened', data: { call: 'intro' } },
      { event: 'cta_book_call_click', data: { location: 'footer' } },
    ]);
  });

  test('opening a project from the work page reports its slug', async ({ page }) => {
    await page.goto('/work');
    const link = page.locator('[data-work-list] a[href^="/work/"]').first();
    const slug = (await link.getAttribute('href'))?.split('/').pop();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/work/${slug}/?$`));
    expect(await events(page)).toContainEqual({ event: 'project_open', data: { slug } });
  });

  test('project clicks count once after client-side navigation in both languages', async ({
    page,
  }) => {
    await page.goto('/bs/work');
    const link = page.locator('[data-work-list] a[href^="/bs/work/"]').first();
    const href = (await link.getAttribute('href')) ?? '';
    const slug = href.split('/').filter(Boolean).at(-1);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/bs/work/${slug}/?$`));
    await page.goBack();
    await expect(page).toHaveURL(/\/bs\/work(?:\?.*)?$/);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/bs/work/${slug}/?$`));
    expect((await events(page)).filter(({ event }) => event === 'project_open')).toEqual([
      { event: 'project_open', data: { slug } },
      { event: 'project_open', data: { slug } },
    ]);
  });

  test('tracks public GitHub and LinkedIn profile clicks without sending their URLs', async ({
    page,
  }) => {
    await page.goto('/about');
    for (const platform of ['github', 'linkedin']) {
      const link = page.locator(`main a[href*="${platform}.com/"]`).first();
      await link.evaluate((element) =>
        element.addEventListener('click', (event) => event.preventDefault()),
      );
      await link.click();
    }
    expect((await events(page)).filter(({ event }) => event === 'profile_link_click')).toEqual([
      { event: 'profile_link_click', data: { platform: 'github' } },
      { event: 'profile_link_click', data: { platform: 'linkedin' } },
    ]);
  });

  test('native video signals distinguish playback and completion without duplicates', async ({
    page,
  }) => {
    await page.goto('/work/kp-bau');
    const player = page.locator('[data-video-player="kp-bau"]');
    await expect(player).toHaveAttribute('data-video-player-state', 'idle');
    const video = player.locator('video');
    // Chromium in CI may lack H.264, so exercise the media event wiring independently of decoding.
    for (const signal of ['ended', 'playing', 'playing', 'ended', 'ended']) {
      await video.dispatchEvent(signal);
    }
    expect((await events(page)).filter(({ event }) => event.startsWith('video_'))).toEqual([
      { event: 'video_play', data: { id: 'kp-bau' } },
      { event: 'video_completed', data: { id: 'kp-bau' } },
    ]);
  });

  test('a client quote counts once, when it is scrolled to', async ({ page }) => {
    await page.goto('/');
    expect(await events(page)).toEqual([]);
    const quotes = page.locator('[data-track-view="home"]');
    await quotes.scrollIntoViewIfNeeded();
    const seen = { event: 'testimonial_view', data: { page: 'home' } };
    await expect.poll(() => events(page)).toEqual([seen]);
    await page.evaluate(() => window.scrollTo(0, 0));
    await quotes.scrollIntoViewIfNeeded();
    expect(await events(page)).toEqual([seen]);
  });

  test('a click on something untracked sends nothing', async ({ page }) => {
    await page.goto('/contact');
    await page.getByRole('heading', { level: 1 }).click();
    expect(await events(page)).toEqual([]);
  });

  test('call type cards report which call opened', async ({ page }) => {
    // The click opens the booking dialog (P1.CONT.02); Cal.com itself is stubbed.
    await page.route(/^https:\/\/cal\.com\//, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub</title>' }),
    );
    await page.goto('/contact');
    const dialog = page.getByRole('dialog', { name: 'Book a call' });
    await page.locator('#intro-call').getByRole('link').click();
    await dialog.getByRole('button', { name: 'Close booking calendar' }).click();
    await expect(dialog).toBeHidden();
    await page.locator('#project-consultation').getByRole('link').click();
    expect(await events(page)).toEqual([
      { event: 'cal_booking_opened', data: { call: 'intro' } },
      { event: 'cal_booking_opened', data: { call: 'consultation' } },
    ]);
  });

  test('a video reports its id when it starts playing', async ({ page }) => {
    await page.goto('/_dev/ui#lite-youtube');
    const root = page.locator('[data-demo="lite-youtube"] [data-lite-youtube]').first();
    await root.getByRole('link', { name: 'Play video: Demo walkthrough' }).click();
    expect(await events(page)).toEqual([{ event: 'video_play', data: { id: 'aaaaaaaaaaa' } }]);
  });

  test('"Meet me" reports the open, and its Book a call button its own location', async ({
    page,
  }) => {
    await page.goto('/_dev/ui#hero-meet-me');
    await page.getByRole('button', { name: 'Meet me' }).click();
    await page
      .getByRole('dialog', { name: 'Hi, I’m Zijad' })
      .getByRole('link', { name: 'Book a call' })
      .click({ noWaitAfter: true });
    expect(await events(page)).toEqual([
      { event: 'meet_me_open', data: undefined },
      { event: 'cal_booking_opened', data: { call: 'intro' } },
      { event: 'cta_book_call_click', data: { location: 'meet-me' } },
    ]);
  });

  test('the live project link reports the slug', async ({ page }) => {
    await page.route('https://example.com/**', (route) => route.abort());
    await page.goto('/_dev/case-study');
    const live = page.locator('.summary a[data-track="outbound_live_project"]');
    await expect(live).toHaveAttribute('data-track-slug', /^[a-z0-9-]+$/);
    // The link leaves the site; only the click matters here, so its navigation is cancelled.
    await live.evaluate((el) => el.addEventListener('click', (event) => event.preventDefault()));
    await live.click();
    expect((await events(page))[0]).toMatchObject({ event: 'outbound_live_project' });
  });

  test('works without the tracker (previews, Do Not Track)', async ({ page }) => {
    // Runs after the recorder from beforeEach, so the page has no `window.umami` at all.
    await page.addInitScript(() => {
      delete (window as unknown as { umami?: unknown }).umami;
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/contact');
    await page
      .locator('footer')
      .getByRole('link', { name: 'Book a call' })
      .click({ noWaitAfter: true });
    expect(errors).toEqual([]);
  });
});
