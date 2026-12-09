import { expect, test } from '../fixtures/stable';

// Full case study template (P1.WORK.03), rendered from demo fixtures at /_dev/case-study.
const PAGE = '/_dev/case-study';

test('renders all sections of a full case study in order', async ({ page }) => {
  await page.goto(PAGE);

  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(page.locator('main h1')).toHaveText('Demo Clinic: one place for every appointment');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Work');
  await expect(page.getByRole('region', { name: 'Project summary' })).toContainText(
    'Web app development',
  );

  const sections = await page.locator('main h2').allTextContents();
  expect(sections.map((s) => s.trim())).toEqual([
    'The challenge',
    'Who uses it and how',
    'The solution',
    'Architecture',
    'Process',
    'Before and after',
    'Results',
    'Video walkthrough',
    "In the client's words",
    'Next project',
  ]);

  // Body text carries the FX shield like every other text block (P1.FX.12).
  await expect(page.locator('main h2').first()).toHaveAttribute('data-fx-shield', 'large');
  await expect(page.locator('main p', { hasText: 'how the client worked before' })).toHaveAttribute(
    'data-fx-shield',
    'accent',
  );
  await expect(page.getByRole('link', { name: /demo external link/ })).toHaveAttribute(
    'rel',
    /noopener/,
  );

  await expect(
    page.getByRole('link', { name: 'Demo Booking: the next demo project' }),
  ).toHaveAttribute('href', '/work/demo-booking');
  await expect(page.getByRole('link', { name: 'All projects' })).toHaveAttribute('href', '/work');
});

for (const width of [320, 375, 1280, 1920]) {
  test(`has no horizontal overflow at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
