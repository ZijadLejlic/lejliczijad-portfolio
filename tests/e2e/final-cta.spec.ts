import { expect, test } from '../fixtures/stable';

// Home final CTA (P1.HOME.10): Book a call sends the analytics event with its own location.
test.describe('Home final CTA', () => {
  test('Book a call reports cta_book_call_click with location final-cta', async ({ page }) => {
    await page.addInitScript(() => {
      const events: unknown[] = [];
      (window as unknown as { __events: unknown[] }).__events = events;
      (window as unknown as { umami: unknown }).umami = {
        track: (event: string, data?: unknown) => events.push({ event, data }),
      };
    });
    await page.route('https://cal.com/**', (route) => route.abort());
    await page.goto('/');
    const section = page.getByRole('region', { name: 'Let’s build something' });
    await expect(section.getByRole('heading', { level: 2 })).toHaveCount(1);
    await section.getByRole('link', { name: 'Book a call' }).click({ noWaitAfter: true });
    const events = await page.evaluate(
      () => (window as unknown as { __events: unknown[] }).__events,
    );
    expect(events).toEqual([
      { event: 'cal_booking_opened', data: { call: 'intro' } },
      { event: 'cta_book_call_click', data: { location: 'final-cta' } },
    ]);
  });

  test('leads to the estimate calculator', async ({ page }) => {
    await page.goto('/');
    const teaser = page.getByRole('region', { name: 'What would your project cost?' });
    await expect(teaser).toContainText('No email required to see your result.');
    const main = page.locator('main');
    await expect(main.getByRole('link', { name: 'Get an estimate' })).toHaveCount(1);
    await expect(
      page.getByRole('region', { name: 'Let’s build something' }).getByRole('link'),
    ).toHaveCount(1);
    await teaser.getByRole('link', { name: 'Get an estimate' }).click();
    await expect(page).toHaveURL(/\/estimate(?:\?|$)/);
    await expect(
      page.getByRole('heading', { name: 'What would your project cost?' }),
    ).toBeVisible();
  });

  for (const width of [375, 1280]) {
    test(`keeps the estimate promotion within the viewport at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const teaser = page.getByRole('region', { name: 'What would your project cost?' });
      const link = teaser.getByRole('link', { name: 'Get an estimate' });
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeVisible();
      const bounds = await link.boundingBox();
      expect(bounds?.x).toBeGreaterThanOrEqual(0);
      expect((bounds?.x ?? width) + (bounds?.width ?? 1)).toBeLessThanOrEqual(width);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(0);
    });
  }

  test('keeps the label dark on the accent while hovered', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Touch devices have no hover.');
    await page.goto('/');
    const button = page.locator('main').getByRole('link', { name: 'Book a call' }).last();
    const before = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
    await button.hover();
    await expect(button).not.toHaveCSS('background-color', before);
    // --color-on-accent; the a:hover rule of base.css used to paint it in the background's blue.
    await expect(button).toHaveCSS('color', 'rgb(5, 5, 7)');
  });

  test('does not overflow at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    await page.getByRole('region', { name: 'Let’s build something' }).scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
