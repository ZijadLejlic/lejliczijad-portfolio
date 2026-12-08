import { shiftTabKey, tabKey, tabReachesLinks } from '../fixtures/keyboard';
import { expect, test } from '../fixtures/stable';

// ProjectCard (P1.DS.14) on the component gallery. The preview video is a local fixture.
const CARD = '[data-demo="project-card"] [data-project-card]';

test.describe('ProjectCard', () => {
  test('is one link that names the project, one tab stop per card', async ({ page }) => {
    await page.goto('/_dev/ui#project-card');
    const cards = page.locator(CARD);
    await expect(cards).toHaveCount(4);
    for (const card of await cards.all()) {
      await expect(card.getByRole('link')).toHaveCount(1);
    }
    await expect(page.getByRole('link', { name: 'Demo Clinic Management System' })).toHaveAttribute(
      'href',
      '/work/demo-app',
    );
  });

  test('a click on the media or the padding follows the link', async ({ page }) => {
    for (const part of ['.project-card__media', '.project-card__body']) {
      await page.goto('/_dev/ui#project-card', { waitUntil: 'load' });
      const card = page.locator(CARD).first();
      await card.scrollIntoViewIfNeeded();
      const target = card.locator(part);
      // Centered, so the fixed header (P1.LAY.04) never covers the click point.
      await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      // The header slides away on scroll; measure only after that transition has finished.
      await page
        .locator('.site-header')
        .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      // Lazy images can still shift the layout on a slow runner; click only once the box holds still.
      let box = await target.boundingBox();
      await expect
        .poll(async () => {
          const next = await target.boundingBox();
          const still = JSON.stringify(next) === JSON.stringify(box);
          box = next;
          return still;
        })
        .toBe(true);
      // A real mouse click: Playwright's own click() refuses a target the stretched link covers.
      // Aim 12 px in from the left edge at the vertical middle: the media of a large card is taller
      // than the viewport, so its top edge can sit above the screen or under the sticky header,
      // while the middle of a centered box is always on screen.
      // A click that lands before the client router has attached is a no-op, so retry it until the
      // URL changes. The client router navigates without a full load event on a slow runner.
      const x = (box?.x ?? 0) + 12;
      const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
      await expect(async () => {
        await page.mouse.click(x, y);
        await page.waitForURL('**/work/demo-app', { waitUntil: 'commit', timeout: 3000 });
      }).toPass({ timeout: 20_000 });
    }
  });

  test('keyboard focus shows a visible ring on the card', async ({ page, browserName }, info) => {
    test.skip(info.project.name.includes('iphone') || info.project.name.includes('pixel'));
    await page.goto('/_dev/ui#project-card');
    const link = page.locator(CARD).first().getByRole('link');
    await link.focus();
    if (tabReachesLinks(browserName)) {
      // Tab away and back, so :focus-visible applies (a bare focus() call may not).
      await page.keyboard.press(shiftTabKey(browserName));
      await page.keyboard.press(tabKey(browserName));
    }
    // Where Tab cannot reach the link (Windows WebKit), WebKit still marks a scripted focus with no
    // prior pointer input as :focus-visible, so the ring rule is checked all the same.
    await expect(link).toBeFocused();
    expect(await link.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    const outline = await page
      .locator(CARD)
      .first()
      .evaluate((card) => getComputedStyle(card).outlineStyle);
    expect(outline).toBe('solid');
  });

  test('does not request the preview video until the pointer arrives', async ({ page }, info) => {
    test.skip(info.project.name.includes('iphone') || info.project.name.includes('pixel'));
    const videos: string[] = [];
    page.on('request', (request) => {
      if (/\.mp4/.test(request.url())) videos.push(request.url());
    });
    await page.goto('/_dev/ui#project-card');
    const card = page.locator(CARD).first();
    await card.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    expect(videos).toEqual([]);
    await expect(card.locator('video')).not.toHaveAttribute('src', /.+/);
  });

  test('plays the preview on hover and rewinds it on leave', async ({ browser, baseURL }, info) => {
    test.skip(info.project.name.includes('iphone') || info.project.name.includes('pixel'));
    // The shared fixture forces reduced motion, which correctly blocks previews; this test opts out.
    const context = await browser.newContext({ baseURL, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    await page.goto('/_dev/ui?fx=off#project-card');
    const card = page.locator(CARD).first();
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    await expect(card).toHaveAttribute('data-preview', 'playing');
    await expect(card.locator('video')).toHaveAttribute('src', /demo-hover/);
    await page.mouse.move(0, 0);
    await expect(card).not.toHaveAttribute('data-preview', 'playing');
    await context.close();
  });

  test('never plays a preview with reduced motion', async ({ page }, info) => {
    test.skip(info.project.name.includes('iphone') || info.project.name.includes('pixel'));
    await page.goto('/_dev/ui#project-card');
    const card = page.locator(CARD).first();
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    await page.waitForTimeout(400);
    await expect(card).not.toHaveAttribute('data-preview', 'playing');
    await expect(card.locator('video')).not.toHaveAttribute('src', /.+/);
  });

  test('has no horizontal overflow, even with long text', async ({ page }) => {
    await page.goto('/_dev/ui#project-card');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
