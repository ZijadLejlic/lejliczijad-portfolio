import { expect, test } from '../fixtures/stable';

test('keeps the desktop portrait clear of the header and the headline', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const face = await page.locator('[data-orbit="hero"]').boundingBox();
  const header = await page.locator('header').first().boundingBox();
  // The H1's own box is as wide as its measure; its lines are what the head must not reach.
  const linesRight = await page.locator('#hero-title').evaluate((title) => {
    const range = document.createRange();
    range.selectNodeContents(title);
    return Math.max(...[...range.getClientRects()].map((line) => line.right));
  });
  if (!face || !header) throw new Error('Missing hero layout');
  expect(face.y).toBeGreaterThanOrEqual(header.y + header.height);
  // The head is centred in its box and about 0.74 as wide as the box is high.
  const headLeft = face.x + face.width / 2 - (face.height * 0.74) / 2;
  expect(headLeft).toBeGreaterThanOrEqual(linesRight);
});

test('changes the preview and progress on keyboard activation', async ({ page, isMobile }) => {
  await page.goto('/');
  const projects = page.locator('[data-selected-work] h3 a');
  await projects.nth(1).focus();
  await expect(projects.nth(1).locator('img.detail')).toHaveCSS('opacity', '1');
  const steps = page.locator('[data-process-steps] button');
  await steps.last().focus();
  await page.keyboard.press('Enter');
  await expect(steps.last()).toHaveAttribute('aria-current', 'step');
  const description = 'We go live together, and I stay available to fix and improve afterward.';
  if (isMobile) {
    // One column is an accordion without the summary (P5.UP.04).
    await expect(steps.last()).toHaveAttribute('aria-expanded', 'true');
    await expect(
      page.locator('[data-process-steps] li').last().getByText(description),
    ).toBeVisible();
  } else {
    // The number column turns to the last of its five lines; the window shows that one.
    const number = page.locator('.step-summary strong');
    const shown = number.locator('[data-index="05"]');
    await expect
      .poll(async () => {
        const [frame, line] = [await number.boundingBox(), await shown.boundingBox()];
        return frame && line ? Math.abs(line.y - frame.y) : Infinity;
      })
      .toBeLessThan(1);
    await expect(page.locator('.step-summary').getByText(description)).toBeVisible();
  }
});
