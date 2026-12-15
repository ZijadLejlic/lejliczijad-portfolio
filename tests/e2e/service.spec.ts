import { expect, test } from '../fixtures/stable';

// Service page template (P2.SRV.02), rendered from demo fixtures at /_dev/service.
const PAGE = '/_dev/service';

test('shows every section of the template in order', async ({ page }) => {
  await page.goto(PAGE);

  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Services');

  await expect(page.locator('main h2')).toHaveText([
    'What you get',
    'Who it is for',
    'How it works',
    'Relevant projects',
    'Technologies',
    'Price and timeline',
    'Frequently asked questions',
    'Ready to talk about your project?',
  ]);

  await expect(page.getByText('Demo intro paragraph')).toBeVisible();
  await expect(page.locator('.service__step')).toHaveCount(3);
  await expect(
    page.getByRole('region', { name: 'Relevant projects' }).locator('article'),
  ).toHaveCount(2);
  await expect(page.getByText('Projects typically from €4,500')).toBeVisible();
  await expect(page.locator('.service__faq details')).toHaveCount(4);
  await expect(page.getByRole('link', { name: 'Book a call' }).last()).toHaveAttribute(
    'href',
    '/contact',
  );
  await expect(page.getByRole('link', { name: 'Get an estimate' })).toHaveAttribute(
    'href',
    '/estimate',
  );
});

test('shows a quote line instead of a number when there is no starting price', async ({ page }) => {
  await page.goto(`${PAGE}?price=none`);
  await expect(page.getByText('Projects typically from')).toHaveCount(0);
  await expect(page.getByText('Book a call and I will send a quote.')).toBeVisible();
});

test('opens a FAQ answer with the keyboard', async ({ page }) => {
  await page.goto(PAGE);
  const summary = page.locator('.service__faq summary').first();
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Demo answer one.')).toBeVisible();
});

test('emits one JSON-LD graph with Service and FAQPage', async ({ page }) => {
  await page.goto(PAGE);
  const types = await page.evaluate(() => {
    const script = document.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(script?.textContent ?? '{}') as { '@graph': { '@type': string }[] };
    return data['@graph'].map((node) => node['@type']);
  });
  expect(types).toEqual(expect.arrayContaining(['Service', 'FAQPage', 'BreadcrumbList']));
});

for (const width of [320, 375, 768, 1280, 1920]) {
  test(`has no horizontal overflow at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
