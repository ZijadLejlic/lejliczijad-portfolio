import { expect, test } from '../fixtures/stable';

// VideoPlayer (P2.WORK.07, ADR-029) on a real case study. Playwright's Chromium has no H.264, so
// these tests check the requests and the controls; playback was checked on an iPhone.
const PAGE = '/work/kp-bau';
const FILE = '/media/kp-bau.mp4';

test.describe('VideoPlayer', () => {
  test('loads no video before play, then hands over to the native controls', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(new URL(request.url()).pathname));
    await page.goto(PAGE);
    const player = page.locator('[data-video-player="kp-bau"]');
    const play = player.getByRole('button', { name: /^Play video:/ });
    await play.scrollIntoViewIfNeeded();
    await expect(player).toHaveAttribute('data-video-player-state', 'idle');
    const before = await player.boundingBox();
    expect(requests).not.toContain(FILE);

    const request = page.waitForRequest((candidate) => candidate.url().endsWith(FILE));
    await play.focus();
    await page.keyboard.press('Enter');
    await request;

    const video = player.locator('video');
    await expect(video).toHaveAttribute('src', FILE);
    await expect(player).toHaveAttribute('data-video-player-state', 'started');
    await expect(video).toHaveAttribute('controls', /.*/);
    await expect(video).toHaveAttribute('aria-label', /promo/);
    await expect(video).toBeFocused();
    await expect(play).toBeHidden();
    expect((await player.boundingBox())?.height).toBeCloseTo(before?.height ?? 0, 0);
  });

  test('keeps the portrait box inside the page', async ({ page }) => {
    await page.goto(PAGE);
    const box = await page.locator('[data-video-player="kp-bau"]').boundingBox();
    expect((box?.height ?? 0) / (box?.width ?? 1)).toBeCloseTo(16 / 9, 1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  });

  for (const [slug, count] of [
    ['avicena', 2],
    ['aligner', 1],
    ['aps-aluminium', 1],
    ['kp-bau', 1],
    ['limont', 1],
    ['rezervacija', 1],
  ] as const) {
    test(`displays all video posters before the case study body for ${slug}`, async ({ page }) => {
      const requests: string[] = [];
      page.on('request', (request) => requests.push(new URL(request.url()).pathname));
      await page.goto(`/work/${slug}`);
      const region = page.getByRole('region', {
        name: count === 1 ? 'Project video' : 'Project videos',
      });
      const players = region.locator('[data-video-player]');
      await expect(players).toHaveCount(count);
      for (const player of await players.all()) {
        await player.scrollIntoViewIfNeeded();
        await expect(player.getByRole('button', { name: /^Play video:/ })).toBeVisible();
        await expect(player.locator('img')).toHaveJSProperty('complete', true);
        await expect
          .poll(() => player.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
          .toBeGreaterThan(0);
        await expect(player.locator('video')).not.toHaveAttribute('src', /.+/);
      }
      expect(requests.filter((path) => path.endsWith('.mp4'))).toEqual([]);
      expect(
        await region.evaluate((element) => {
          const body = document.querySelector('.case-study__body');
          return (
            body !== null &&
            Boolean(element.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING)
          );
        }),
      ).toBe(true);
    });
  }

  test('offers English subtitles where somebody speaks', async ({ page }) => {
    await page.goto('/work/aligner');
    const track = page.locator('[data-video-player="aligner-wear-time"] track');
    await expect(track).toHaveAttribute('srclang', 'en');
    const response = await page.request.get((await track.getAttribute('src')) ?? '');
    expect(response.headers()['content-type']).toContain('text/vtt');
    expect(await response.text()).toMatch(/^WEBVTT/);
  });

  test('the server answers byte ranges, which Safari needs to play', async ({ request }) => {
    const first = await request.get(FILE, { headers: { Range: 'bytes=0-1' } });
    expect(first.status()).toBe(206);
    expect(first.headers()['content-range']).toMatch(/^bytes 0-1\/\d+$/);
    expect((await first.body()).length).toBe(2);
    expect((await request.get('/media/missing.mp4')).status()).toBe(404);
  });
});

test.describe('VideoPlayer without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('has the native controls from the start', async ({ page }) => {
    await page.goto(PAGE);
    const player = page.locator('[data-video-player="kp-bau"]');
    const video = player.locator('noscript video');
    await expect(video).toBeVisible();
    await expect(video).toHaveAttribute('controls', /.*/);
    await expect(video).toHaveAttribute('src', FILE);
    await expect(player.locator('button')).toBeHidden();
  });
});
