import { expect, test } from '../fixtures/stable';

// Footer (P1.LAY.06) on the Home page, which uses BaseLayout without overriding the footer slot.
const footer = 'footer.site-footer';
const WIDTHS = [375, 768, 1280, 1920] as const;

test.describe('Footer', () => {
  test('is the page contentinfo with the CTA, navigation and legal links', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/privacy');

    const bar = page.getByRole('contentinfo');
    await expect(bar).toBeVisible();
    await expect(bar.getByText("Let's work together", { exact: true })).toHaveCount(0);
    await expect(
      bar.getByRole('heading', { level: 2, name: 'Have a project in mind?' }),
    ).toBeVisible();
    await expect(bar.getByRole('link', { name: 'Book a call' })).toHaveAttribute(
      'href',
      '/contact',
    );
    await expect(bar.getByRole('navigation', { name: 'Footer' }).getByRole('link')).toHaveText([
      'Work',
      'Services',
      'About',
      'Process',
      'Blog',
      'Lab',
      'Estimate',
      'FAQ',
      'Free guide',
      'Contact',
    ]);
    await expect(bar.getByRole('navigation', { name: 'Legal' }).getByRole('link')).toHaveText([
      'Privacy',
      'Impressum',
      'Terms',
    ]);
    await expect(bar.getByText('Available for new projects')).toBeVisible();
  });

  test('Home closes with one call to action, its own', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Let’s build something' })).toHaveCount(1);
    const bar = page.getByRole('contentinfo');
    await expect(bar.getByRole('navigation', { name: 'Footer' })).toBeVisible();
    await expect(bar.getByRole('heading')).toHaveCount(0);
    await expect(bar.getByRole('link', { name: 'Book a call' })).toHaveCount(0);
  });

  test('shows the Sarajevo time with the right zone, and keeps it current', async ({ page }) => {
    // Pin the browser clock before the page script runs: one winter and one summer instant.
    await page.clock.install({ time: new Date('2026-12-15T13:05:30Z') });
    await page.goto('/');
    const clock = page.locator(`${footer} [data-local-clock]`);
    await expect(clock).toBeVisible();
    await expect(clock.locator('[data-local-time]')).toHaveText('14:05');
    await expect(clock.locator('[data-local-zone]')).toHaveText('CET');

    // The minute rolls over on its own (timer aimed at the next full minute).
    await page.clock.fastForward(60_000);
    await expect(clock.locator('[data-local-time]')).toHaveText('14:06');
  });

  test('switches to CEST in summer', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-07-15T13:05:30Z') });
    await page.goto('/');
    const clock = page.locator(`${footer} [data-local-clock]`);
    await expect(clock.locator('[data-local-time]')).toHaveText('15:05');
    await expect(clock.locator('[data-local-zone]')).toHaveText('CEST');
  });

  test('hides the clock without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto('/?fx=off');
    await expect(page.locator(`${footer} [data-local-clock]`)).toBeHidden();
    await expect(page.getByRole('link', { name: 'Book a call' }).last()).toBeVisible();
    await context.close();
  });

  for (const width of WIDTHS) {
    test(`stays inside the margins at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/privacy');

      const overflow = await page.evaluate(() => {
        const root = document.documentElement;
        const viewport = root.clientWidth;
        const outside = [...document.querySelectorAll('.site-footer *')]
          .filter((el) => el.getClientRects().length > 0)
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.right > viewport + 0.5 || box.left < -0.5;
          })
          .map((el) => el.className || el.tagName);
        return { scrollWidth: root.scrollWidth, viewport, outside };
      });
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.viewport);
      expect(overflow.outside).toEqual([]);
    });
  }

  test('footer links reach every target size of 24 px or more', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/privacy');
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('.site-footer a')]
        .map((a) => ({ text: a.textContent?.trim(), ...a.getBoundingClientRect().toJSON() }))
        .filter((box) => box.height < 24 && box.text !== undefined)
        .map((box) => box.text),
    );
    expect(small).toEqual([]);
  });
});
