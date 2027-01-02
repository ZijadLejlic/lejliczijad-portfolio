import { expect, test } from '../fixtures/stable';

// Services overview (P2.SRV.01): two main cards and four more, with anchors, Home links without a page land on them, no overflow.
test.describe('services overview', () => {
  test('shows h1, six service cards and the CTA', async ({ page }) => {
    await page.goto('/services');
    await expect(page.locator('main h1')).toHaveText('Services');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Services');
    await expect(page.locator('[data-service]')).toHaveCount(6);
    await expect(page.locator('[data-service-tier="main"]')).toHaveCount(2);
    await expect(page.locator('[data-service-tier="additional"]')).toHaveCount(4);
    await expect(page.locator('#web-app-development a[href="/work/limont"]')).toBeVisible();
    await expect(page.locator('#web-app-development')).toContainText('From €3,000');
    await expect(page.locator('#website-development a[href="/work/aligner"]')).toBeVisible();
    await expect(page.locator('#website-development')).toContainText('From €1,250');
    await expect(page.getByRole('heading', { name: 'Also available' })).toBeVisible();
    await expect(page.locator('#seo')).toContainText('Search engine optimization');
    await expect(page.getByRole('link', { name: 'Book a call' }).first()).toBeVisible();
  });

  test('shows different images and localized examples on the Bosnian overview without JS', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/bs/services?fx=off');
    await expect(page.locator('#web-app-development')).toContainText('Od 3.000 €');
    await expect(page.locator('#website-development')).toContainText('Od 1.250 €');
    await expect(page.locator('#web-app-development a[href="/bs/work/limont"]')).toBeVisible();
    await expect(page.locator('#website-development a[href="/bs/work/aligner"]')).toBeVisible();
    const overviewImages = await page
      .locator('[data-service-tier="main"] img')
      .evaluateAll((images) => images.map((image) => image.getAttribute('src')));
    await page.goto('/bs?fx=off');
    const homeImages = await page
      .locator('[data-service-tier="main"] img')
      .evaluateAll((images) => images.map((image) => image.getAttribute('src')));
    expect(overviewImages).toHaveLength(2);
    expect(homeImages).toHaveLength(2);
    expect(new Set([...overviewImages, ...homeImages]).size).toBe(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
    await context.close();
  });

  test('keeps the price above the full image and highlights keyboard focus', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/services');
    const card = page.locator('#web-app-development');
    const price = card.getByText('From €3,000');
    const preview = card.getByRole('img');
    await expect(preview).toHaveCSS('object-fit', 'contain');
    const priceBox = await price.boundingBox();
    const previewBox = await preview.boundingBox();
    expect(priceBox).not.toBeNull();
    expect(previewBox).not.toBeNull();
    expect((priceBox?.y ?? 0) + (priceBox?.height ?? 0)).toBeLessThan(previewBox?.y ?? 0);
    const restBorder = await card.evaluate((element) => getComputedStyle(element).borderTopColor);
    await card.getByRole('link', { name: 'Example: Limont invoicing system' }).focus();
    await expect(card).not.toHaveCSS('border-top-color', restBorder);
  });

  test('links supported services to the matching calculator type', async ({ page }) => {
    await page.goto('/services');
    const links = page.locator('main [data-service] a[href^="/estimate#type="]');
    await expect(links).toHaveCount(2);
    await expect(
      page.locator('#seo a[href^="/estimate"], #ai-integration a[href^="/estimate"]'),
    ).toHaveCount(0);
    await expect(
      page.getByRole('region', { name: 'Let’s build something' }).getByRole('link'),
    ).toHaveCount(1);
    await page
      .locator('#web-app-development')
      .getByRole('link', { name: 'Get an estimate for web application development' })
      .click();
    await expect(page.getByRole('radio', { name: 'Custom web app (MVP)' })).toBeChecked();
  });

  test('Home card links open the service page', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('[data-service="promo-videos"] a');
    await expect(link).toHaveAttribute('href', '/services/promo-videos');
  });

  for (const width of [320, 375, 1280]) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/services');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
