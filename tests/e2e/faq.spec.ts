import { expect, test } from '../fixtures/stable';

// FAQ (P2.PAGES.02): five groups of native <details>, FAQPage JSON-LD that matches what is visible,
// a #id link opens its question, no overflow.
test.describe('faq', () => {
  test('shows one h1, five group headings and 25–35 questions', async ({ page }) => {
    await page.goto('/faq');
    await expect(page.locator('main h1')).toHaveText('Frequently asked questions');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('FAQ');
    await expect(page.locator('[data-faq] h2')).toHaveCount(5);
    const questions = await page.locator('[data-faq] details').count();
    expect(questions).toBeGreaterThanOrEqual(25);
    expect(questions).toBeLessThanOrEqual(35);
  });

  test('FAQPage JSON-LD has the same questions as the page', async ({ page }) => {
    await page.goto('/faq');
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    const graph = (
      JSON.parse(ld ?? '{}') as { '@graph': { '@type': string; mainEntity?: unknown }[] }
    )['@graph'];
    const faq = graph.find((node) => node['@type'] === 'FAQPage');
    const entities = faq?.mainEntity as { name: string; acceptedAnswer: { text: string } }[];
    const names = entities.map((entry) => entry.name);
    const visible = await page.locator('[data-faq] summary .accordion__label').allTextContents();
    expect(names).toEqual(visible.map((text) => text.trim()));
    const answers = await page.locator('[data-faq] details p').allTextContents();
    expect(entities.map((entry) => entry.acceptedAnswer.text)).toEqual(
      answers.map((text) => text.trim()),
    );
  });

  test('a #id link opens its question', async ({ page }) => {
    await page.goto('/faq#payment-methods');
    await expect(page.locator('details#payment-methods')).toHaveAttribute('open', '');
    await page.goto('/faq');
    await expect(page.locator('details#payment-methods')).not.toHaveAttribute('open', '');
    await page.evaluate(() => {
      window.location.hash = '#code-ownership';
    });
    await expect(page.locator('details#code-ownership')).toHaveAttribute('open', '');
  });

  test('a question opens with the keyboard', async ({ page }) => {
    await page.goto('/faq');
    const summary = page.locator('details#code-ownership summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('details#code-ownership')).toHaveAttribute('open', '');
  });

  for (const width of [320, 375, 768, 1280]) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/faq');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
