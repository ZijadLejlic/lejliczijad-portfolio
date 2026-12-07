import { expect, test } from '../fixtures/stable';

// Accordion (P1.DS.18) on the component gallery: native <details>, keyboard operable, exclusive
// groups, wraps without overflowing.
const free = '[data-demo-group="free"]';
const exclusive = '[data-demo-group="exclusive"]';

test.describe('Accordion', () => {
  test('toggles with Enter and Space on the summary', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard path; touch is covered by the click test');
    await page.goto('/_dev/ui#accordion');
    const second = page.locator(`${free} details`).nth(1);
    const summary = second.locator('summary');

    await summary.focus();
    await expect(summary).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(second).toHaveAttribute('open', '');
    await page.keyboard.press('Space');
    await expect(second).not.toHaveAttribute('open', '');
  });

  test('opens on click and shows the panel', async ({ page }) => {
    await page.goto('/_dev/ui#accordion');
    const second = page.locator(`${free} details`).nth(1);
    await second.locator('summary').click();
    await expect(second).toHaveAttribute('open', '');
    await expect(second.getByText('I work from CET')).toBeVisible();
  });

  test('items with the same name close each other', async ({ page }) => {
    await page.goto('/_dev/ui#accordion');
    const one = page.locator(`${exclusive} details`).first();
    const two = page.locator(`${exclusive} details`).nth(1);
    await expect(one).toHaveAttribute('open', '');
    await two.locator('summary').click();
    await expect(two).toHaveAttribute('open', '');
    await expect(one).not.toHaveAttribute('open', '');
  });

  test('chevron is hidden from assistive tech and a long question does not overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/_dev/ui#accordion');
    await expect(page.locator(`${free} .accordion__icon`).first()).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    // Scoped to the accordions: the gallery's props tables overflow on their own (not this task).
    const overflow = await page.evaluate(() =>
      Math.max(
        ...[...document.querySelectorAll('[data-demo="accordion"] .accordion')].map(
          (el) => el.getBoundingClientRect().right - document.documentElement.clientWidth,
        ),
      ),
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
