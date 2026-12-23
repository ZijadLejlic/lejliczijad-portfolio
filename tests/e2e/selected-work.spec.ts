import { expect, test } from '../fixtures/stable';

// Home Selected work (P1.HOME.05): every card leads to a case study that exists. Drafts are built
// on dev and preview, so the section is there even while the featured project is a draft.
const WIDTHS = [320, 375, 768, 1280, 1920] as const;

test.describe('Home selected work', () => {
  test('links every card to an existing case study', async ({ page }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'Projects I built for clients' });
    const links = section.getByRole('heading', { level: 3 }).getByRole('link');
    await expect(links.first()).toBeAttached();
    const hrefs = await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')));
    expect(hrefs.length).toBeLessThanOrEqual(5);
    for (const href of hrefs) {
      expect(href).toMatch(/^\/work\/[a-z0-9-]+$/);
      expect((await page.request.get(href ?? '')).status()).toBe(200);
    }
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
