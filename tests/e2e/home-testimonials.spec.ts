import AxeBuilder from '@axe-core/playwright';

import { expect, test } from '../fixtures/stable';

import avicena from '../../src/content/testimonials/avicena-owner.json' with { type: 'json' };
import rezervacija from '../../src/content/testimonials/rezervacija-owner.json' with { type: 'json' };
import petrol from '../../src/content/testimonials/karamujic-petrol-owner.json' with { type: 'json' };
import limont from '../../src/content/testimonials/limont-owner.json' with { type: 'json' };

const reviews = [avicena, petrol, limont, rezervacija];

// Home Testimonials (P1.HOME.08, P5.UP.13): the four picked quotes, between Services and Process.
test.describe('Home testimonials', () => {
  test('shows four approved translations first, with its verbatim original and project', async ({
    page,
  }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'What changed for my clients' });
    const slides = section.locator('[data-testimonial-slide]');
    await expect(slides).toHaveCount(reviews.length);
    for (const [index, review] of reviews.entries()) {
      const slide = slides.nth(index);
      const original = slide.locator('blockquote[lang="bs"]');
      await expect(slide.locator('blockquote').first()).toHaveAttribute('lang', 'en');
      await expect(slide.locator('blockquote[lang="en"] p')).toHaveText(review.quoteEn);
      await expect(original.locator('p')).toHaveText(review.quote);
      await expect(original).toBeHidden();
      await expect(
        slide.getByRole('link', { name: `View project: ${review.company}` }),
      ).toHaveAttribute('href', `/work/${review.projectRef}`);
      await expect(slide.locator('.testimonial-card__logo')).toHaveCount(1);
    }
  });

  test('counts to four and steps with the buttons, without a scrollbar', async ({ page }) => {
    await page.goto('/?fx=off');
    const slider = page.locator('[data-testimonial-slider]');
    await slider.scrollIntoViewIfNeeded();
    const status = slider.getByRole('status');
    await expect(status).toHaveText(/^Testimonials? 1(–\d)? of 4$/);
    await expect(slider.locator('[data-testimonial-track]')).toHaveCSS('scrollbar-width', 'none');
    const next = slider.getByRole('button', { name: 'Next testimonial' });
    await next.focus();
    await page.keyboard.press('Enter');
    await expect(status).toHaveText(/^Testimonials? 2(–\d)? of 4$/);
  });

  test('opens and closes the original on keyboard and keeps focus', async ({ page }) => {
    await page.goto('/');
    const slide = page.locator('[data-testimonial-slide]').first();
    const disclosure = slide.locator('summary');
    await disclosure.focus();
    await page.keyboard.press('Enter');
    await expect(slide.locator('blockquote[lang="bs"]')).toBeVisible();
    await expect(disclosure).toBeFocused();
    await page.keyboard.press('Space');
    await expect(slide.locator('blockquote[lang="bs"]')).toBeHidden();
    await expect(disclosure).toBeFocused();
  });

  test('scrolls the row when keyboard focus reaches a later project link', async ({ page }) => {
    await page.goto('/');
    const slider = page.locator('[data-testimonial-slider]');
    const link = slider.getByRole('link', { name: 'View project: Rezervacija.app' });
    await link.focus();
    await expect(link).toBeFocused();
    await expect
      .poll(() => slider.locator('[data-testimonial-track]').evaluate((el) => el.scrollLeft))
      .toBeGreaterThan(0);
  });

  test('has no accessibility violations with the original expanded', async ({ page }) => {
    await page.goto('/?fx=off');
    const slider = page.locator('[data-testimonial-slider]');
    await slider.locator('summary').first().click();
    const result = await new AxeBuilder({ page })
      .include('[data-testimonial-slider]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(result.violations).toEqual([]);
  });

  test('original and project links work without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    try {
      await page.goto('/');
      const slide = page.locator('[data-testimonial-slide]').first();
      await slide.locator('summary').click();
      await expect(slide.locator('blockquote[lang="bs"]')).toBeVisible();
      await slide.getByRole('link', { name: 'View project: PZU Avicena' }).click();
      await expect(page).toHaveURL(/\/work\/avicena\/?$/);
    } finally {
      await context.close();
    }
  });

  for (const width of [320, 375, 1280]) {
    test(`does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await page.locator('[data-testimonial-slider]').scrollIntoViewIfNeeded();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
