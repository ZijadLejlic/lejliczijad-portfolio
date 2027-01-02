import { expect, test } from '../fixtures/stable';

// The Bosnian version (P5.UP.25, ADR-034): every translated page says so to the browser and to
// search engines, links keep the visitor in Bosnian, and the switch leads to the same page in the
// other language.
const PAGES = ['', '/work', '/services', '/contact', '/work/avicena', '/work/aligner'] as const;
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };

/** Words of the English interface that would show a text without its translation. */
const ENGLISH =
  /\b(the|with|your|and|view|project|book|next|testimonials?|available|local time)\b/i;

test.describe('Bosnian pages', () => {
  for (const page of PAGES) {
    test(`/bs${page} is a Bosnian page with its alternates`, async ({ page: tab }) => {
      const response = await tab.goto(`/bs${page}`);
      expect(response?.status()).toBe(200);
      await expect(tab.locator('html')).toHaveAttribute('lang', 'bs');
      await expect(tab.locator('h1')).toHaveCount(1);

      const alternate = (hreflang: string) =>
        tab.locator(`link[rel="alternate"][hreflang="${hreflang}"]`);
      const english = page === '' ? '/' : page;
      await expect(alternate('bs')).toHaveAttribute('href', new RegExp(`/bs${page}$`));
      await expect(alternate('en')).toHaveAttribute('href', new RegExp(`[^s]${english}$`));
      await expect(alternate('x-default')).toHaveAttribute('href', new RegExp(`[^s]${english}$`));
      await expect(tab.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        new RegExp(`/bs${page}$`),
      );
    });

    test(`/bs${page} has no English text left in its own controls`, async ({ page: tab }) => {
      await tab.goto(`/bs${page}`);
      const names = await tab
        .locator('[aria-label], [alt]')
        .evaluateAll((elements) =>
          elements.map((el) => el.getAttribute('aria-label') ?? el.getAttribute('alt') ?? ''),
        );
      const labels = await tab.locator('a, button, summary, label, h1, h2, h3, dt').allInnerTexts();
      expect([...names, ...labels].filter((text) => ENGLISH.test(text))).toEqual([]);
    });
  }

  test('an English page links to its Bosnian version in the head', async ({ page }) => {
    await page.goto('/work');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('link[rel="alternate"][hreflang="bs"]')).toHaveAttribute(
      'href',
      /\/bs\/work$/,
    );
    await page.goto('/faq');
    await expect(page.locator('link[rel="alternate"][hreflang="bs"]')).toHaveCount(0);
  });
});

test.describe('Language switch', () => {
  test('leads to the same page and back, from the header', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/work/avicena');
    const header = page.getByRole('banner');

    await header.getByRole('link', { name: 'BS, Bosanski' }).click();
    await expect(page).toHaveURL(/\/bs\/work\/avicena$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'bs');
    await expect(header.getByRole('link', { name: 'Radovi' })).toBeVisible();

    await header.getByRole('link', { name: 'EN, English' }).click();
    await expect(page).toHaveURL(/[^s]\/work\/avicena$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('is in the menu on a phone', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/contact');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'Bosanski' }).click();
    await expect(page).toHaveURL(/\/bs\/contact$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Razgovarajmo o vašem projektu',
    );
  });

  test('keeps the answers of the calculator, both ways and on Back', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const answers = '#type=web-app&roles=3&step=features';
    await page.goto(`/estimate${answers}`);
    const header = page.getByRole('banner');

    await header.getByRole('link', { name: 'BS, Bosanski' }).click();
    await expect(page).toHaveURL(`/bs/estimate${answers}`);
    await expect(page.locator('[data-estimate-step="features"]')).toBeVisible();

    await header.getByRole('link', { name: 'EN, English' }).click();
    await expect(page).toHaveURL(`/estimate${answers}`);
    await expect(page.locator('[data-estimate-step="features"]')).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(`/bs/estimate${answers}`);
    await expect(page.locator('[data-estimate-step="features"]')).toBeVisible();
  });

  test('keeps the project filter, and nothing else from the address', async ({ page }) => {
    await page.goto('/work?type=video&utm_source=test');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Bosanski' }).click();
    await expect(page).toHaveURL('/bs/work?type=video');
    await expect(page.getByRole('button', { name: 'Videi' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('a page that is only in English leads to the Bosnian home page', async ({ page }) => {
    await page.goto('/faq');
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'Bosanski' }),
    ).toHaveAttribute('href', '/bs');
  });
});

test.describe('Bosnian behaviour', () => {
  test('the contact form checks its fields in Bosnian', async ({ page }) => {
    await page.goto('/bs/contact');
    await page.getByRole('button', { name: 'Pošaljite poruku' }).click();
    await expect(page.getByText('Unesite ispravnu email adresu.')).toBeVisible();
    await expect(page.getByText('Provjerite označena polja.')).toBeVisible();
  });

  test('the project filter reports in Bosnian', async ({ page }) => {
    await page.goto('/bs/work');
    await page.getByRole('button', { name: 'Web aplikacije' }).click();
    await expect(page.getByText('Prikazano: 5 web aplikacija.')).toBeAttached();
  });
});
