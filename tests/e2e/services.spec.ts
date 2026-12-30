import { expect, test } from '../fixtures/stable';

// Home Services section (P1.HOME.06): six rows, one h2, linking to its page or its card on /services.
const WIDTHS = [320, 375, 768, 1280, 1920] as const;

test.describe('Home services', () => {
  test('shows six services under one h2 and links each row to its page or card', async ({
    page,
  }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'What I can build for you' });
    await expect(section.getByRole('heading', { level: 2 })).toHaveCount(1);
    await expect(section.locator('summary h3')).toHaveText([
      'Web application development',
      'Website development',
      'Promo videos',
      'Educational videos',
      'Search engine optimization',
      'AI integration',
    ]);
    await expect(section.locator('details a')).toHaveCount(6);
    await expect(section.locator('[data-service-tier="main"]')).toHaveCount(2);
    await expect(section.locator('[data-service-tier="additional"]')).toHaveCount(4);
    await section.locator('[data-service="seo"] summary').click();
    await expect(section.locator('details[open]')).toHaveCount(1);
    await expect(section.locator('[data-service="seo"] a')).toBeVisible();
    await expect(section.locator('[data-service="seo"] a')).toHaveAttribute(
      'href',
      '/services/seo',
    );
    await expect(section.locator('[data-service="promo-videos"] a')).toHaveAttribute(
      'href',
      '/services/promo-videos',
    );
  });

  test('is visible without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('summary').getByText('AI integration')).toBeVisible();
    await context.close();
  });

  test('icons are whole at once without JavaScript and with reduced motion', async ({
    browser,
    baseURL,
  }) => {
    for (const options of [{ javaScriptEnabled: false }, { reducedMotion: 'reduce' }] as const) {
      const context = await browser.newContext({ ...options, baseURL });
      const page = await context.newPage();
      await page.goto('/?fx=off');
      const icons = page.locator('[data-draw-icon]');
      await expect(icons).toHaveCount(6);
      for (const shape of await icons.locator('> *').all()) {
        await expect(shape).toHaveCSS('stroke-dasharray', 'none');
      }
      await context.close();
    }
  });

  test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('icons draw on entry and again when a row opens by keyboard', async ({ page }) => {
      await page.goto('/');
      const section = page.locator('[data-services]');
      const states = (selector: string) =>
        section
          .locator(`${selector} [data-draw-icon] > *`)
          .evaluateAll((shapes) =>
            shapes.flatMap((shape) => shape.getAnimations().map((a) => a.playState)),
          );

      await expect.poll(async () => new Set(await states('li'))).toEqual(new Set(['paused']));
      await section.scrollIntoViewIfNeeded();
      await expect.poll(() => states('li')).toEqual([]);

      const row = section.locator('[data-service="website-development"]');
      await row.locator('summary').focus();
      await page.keyboard.press('Enter');
      await expect(row.locator('details')).toHaveAttribute('open', '');
      expect(await states('[data-service="website-development"]')).toContain('running');
      expect(await states('[data-service="web-app-development"]')).toEqual([]);
      await expect.poll(() => states('li')).toEqual([]);
    });
  });

  for (const width of WIDTHS) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await page.locator('[data-services]').scrollIntoViewIfNeeded();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
