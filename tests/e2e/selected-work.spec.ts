import { expect, test } from '../fixtures/stable';

// Home Selected work (P1.HOME.05): every card leads to a case study that exists. Drafts are built
// on dev and preview, so the section is there even while the featured project is a draft.
const WIDTHS = [320, 375, 768, 1280, 1920] as const;

test.describe('Home selected work', () => {
  test('links every card to an existing case study', async ({ page }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'Work I have shipped' });
    const links = section.getByRole('heading', { level: 3 }).getByRole('link');
    await expect(links.first()).toBeAttached();
    const hrefs = await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')));
    expect(hrefs.length).toBeLessThanOrEqual(5);
    for (const href of hrefs) {
      expect(href).toMatch(/^\/work\/[a-z0-9-]+$/);
      expect((await page.request.get(href ?? '')).status()).toBe(200);
    }
  });

  test('shows specific business purposes instead of type and year', async ({ page }) => {
    await page.goto('/');
    const descriptions = page.locator('[data-selected-work] .project-description');
    await expect(descriptions).toHaveCount(5);
    await expect(descriptions).toContainText([
      'Patient records & clinic management',
      'Fuel inventory across six stations',
      'Online salon booking',
      'Invoicing & delivery note management',
      'Construction site & equipment tracking',
    ]);
  });

  test('opens the case study from the keyboard', async ({ page, isMobile }) => {
    test.skip(isMobile, 'No keyboard on touch projects.');
    await page.goto('/');
    const link = page.locator('[data-selected-work] h3 a').first();
    const href = await link.getAttribute('href');
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });

  test('is visible without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('[data-selected-work] h3').first()).toBeVisible();
    const images = page.locator('[data-selected-work] img.current');
    await expect(images).toHaveCount(5);
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toBeVisible();
      await expect
        .poll(() => image.evaluate((img) => (img as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
    }
    await expect(page.locator('[data-selected-work] .result').first()).toContainText(
      'About 50 inquiries',
    );
    await page.locator('[data-selected-work] a').nth(1).click();
    await expect(page).toHaveURL(/\/work\/karamujic-petrol/);
    await context.close();
  });

  test('opens a card in one tap', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      hasTouch: true,
      viewport: { width: 375, height: 812 },
    });
    const page = await context.newPage();
    await page.goto('/?fx=off');
    await page.locator('[data-selected-work] a').first().tap();
    await expect(page).toHaveURL(/\/work\/avicena/);
    await context.close();
  });

  for (const width of WIDTHS) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await page.locator('[data-selected-work]').scrollIntoViewIfNeeded();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
