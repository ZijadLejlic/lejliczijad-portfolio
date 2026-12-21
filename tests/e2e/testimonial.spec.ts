import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../fixtures/stable';

// TestimonialCard and TestimonialSlider (P1.DS.15) on the component gallery. The stable fixture
// runs with reduced motion, so the buttons scroll instantly and the tests need no waiting for a
// smooth scroll to settle.
const group = '[data-demo-group="testimonial-slider"]';
const fewGroup = '[data-demo-group="testimonial-slider-few"]';

interface Slider {
  root: Locator;
  track: Locator;
  prev: Locator;
  next: Locator;
  status: Locator;
}

function sliderIn(page: Page, selector: string): Slider {
  const root = page.locator(`${selector} [data-testimonial-slider]`);
  return {
    root,
    track: root.locator('[data-testimonial-track]'),
    prev: root.getByRole('button', { name: 'Previous testimonial' }),
    next: root.getByRole('button', { name: 'Next testimonial' }),
    status: root.locator('[data-testimonial-status]'),
  };
}

async function open(page: Page): Promise<Slider> {
  await page.goto('/_dev/ui#testimonial-slider');
  const slider = sliderIn(page, group);
  await expect(slider.root).toHaveAttribute('data-state', 'interactive');
  await slider.root.scrollIntoViewIfNeeded();
  return slider;
}

const scrollLeft = (track: Locator): Promise<number> => track.evaluate((el) => el.scrollLeft);

/** The controller refreshes the buttons in the frame after a scroll, so wait two frames. */
const settle = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });

test.describe('TestimonialSlider', () => {
  test('is a labelled carousel of numbered slides', async ({ page }) => {
    const { root } = await open(page);
    await expect(root).toHaveAttribute('role', 'region');
    await expect(root).toHaveAttribute('aria-roledescription', 'carousel');
    await expect(root).toHaveAttribute('aria-label', 'Demo client testimonials');
    const slides = root.locator('[data-testimonial-slide]');
    await expect(slides).toHaveCount(5);
    await expect(slides.first()).toHaveAttribute('aria-label', '1 of 5');
    await expect(slides.last()).toHaveAttribute('aria-label', '5 of 5');
  });

  test('buttons move one card at a time and show where you are', async ({ page }) => {
    const { track, prev, next, status } = await open(page);
    await expect(prev).toHaveAttribute('aria-disabled', 'true');
    await expect(next).not.toHaveAttribute('aria-disabled', 'true');
    const first = (await status.textContent()) ?? '';
    expect(first).toMatch(/^Testimonials? 1/);

    await next.click();
    await expect(prev).not.toHaveAttribute('aria-disabled', 'true');
    await expect.poll(() => scrollLeft(track)).toBeGreaterThan(0);
    await expect(status).not.toHaveText(first);

    await prev.click();
    await expect.poll(() => scrollLeft(track)).toBe(0);
    await expect(prev).toHaveAttribute('aria-disabled', 'true');
    await expect(status).toHaveText(first);
  });

  test('Next is disabled at the end and does nothing there', async ({ page }) => {
    const { track, next, status } = await open(page);
    for (let press = 0; press < 6; press++) {
      if ((await next.getAttribute('aria-disabled')) === 'true') break;
      await next.click();
      await settle(page);
    }
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(status).toContainText('5 of 5');
    const end = await scrollLeft(track);
    await next.click({ force: true });
    await expect.poll(() => scrollLeft(track)).toBe(end);
  });

  test('keeps keyboard focus on a button that becomes disabled', async ({ page }) => {
    const { next } = await open(page);
    await next.focus();
    for (let press = 0; press < 6; press++) {
      if ((await next.getAttribute('aria-disabled')) === 'true') break;
      await page.keyboard.press('Enter');
      await settle(page);
    }
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(next).toBeFocused();
  });

  test('the row takes focus and scrolls with the keyboard', async ({ page, browserName }) => {
    test.skip(
      browserName === 'webkit' || test.info().project.use.hasTouch === true,
      'Safari needs Full Keyboard Access to Tab to a scroll area; touch projects have no keyboard.',
    );
    const { track, prev, next } = await open(page);
    await next.focus();
    await page.keyboard.press('Tab');
    await expect(track).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => scrollLeft(track)).toBeGreaterThan(0);
    await expect(prev).not.toHaveAttribute('aria-disabled', 'true');
  });

  test('swiping or scrolling the row updates the buttons and the position text', async ({
    page,
  }) => {
    const { track, prev, next, status } = await open(page);
    const first = (await status.textContent()) ?? '';
    await track.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(prev).not.toHaveAttribute('aria-disabled', 'true');
    await expect(status).not.toHaveText(first);
    await expect(status).toContainText('of 5');
  });

  test('never moves on its own', async ({ page }) => {
    const { track } = await open(page);
    await page.waitForTimeout(1500);
    expect(await scrollLeft(track)).toBe(0);
  });

  test('a single card has no buttons', async ({ page }) => {
    await page.goto('/_dev/ui#testimonial-slider');
    const single = sliderIn(page, fewGroup);
    await expect(single.root).toHaveAttribute('data-state', 'static');
    await expect(single.prev).toBeHidden();
    await expect(single.next).toBeHidden();
  });

  test('buttons are at least 44 px square', async ({ page }) => {
    const { prev, next } = await open(page);
    for (const button of [prev, next]) {
      const box = await button.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });

  test('has no horizontal page scroll from 320 to 1920 px', async ({ page, isMobile }) => {
    // The test sets its own widths, so the desktop projects cover them all. On an emulated phone
    // (scale factor 3) a 1920 px viewport is no real device and renders 5760x2700 px frames that
    // a loaded CI runner cannot paint in time.
    test.skip(isMobile, 'Width sweep runs in the desktop projects');
    await page.goto('/_dev/ui#testimonial-slider');
    for (const width of [320, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const slider = sliderIn(page, group).root;
      // boundingBox needs no scrolling, and the x position does not depend on the scroll offset.
      const box = await slider.boundingBox();
      expect(box).not.toBeNull();
      // The slider itself must stay inside the viewport; its row scrolls internally.
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width + 1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      // /_dev/ui has wide prop tables that overflow on desktop (known, not this component), so
      // only the slider's own box is asserted at desktop widths.
      if (width <= 375) expect(overflow).toBeLessThanOrEqual(0);
    }
  });

  test('works without JavaScript as a plain scrolling row', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto('/_dev/ui?fx=off');
    const { root, track, prev } = sliderIn(page, group);
    await expect(root).toHaveAttribute('data-state', 'static');
    await expect(prev).toBeHidden();
    await expect(track).toHaveAttribute('tabindex', '0');
    expect(await track.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await context.close();
  });
});

test.describe('TestimonialCard', () => {
  const cards = '[data-demo-group="testimonial-cards"] .testimonial-card';

  test('shows the quote, the person and the small print', async ({ page }) => {
    await page.goto('/_dev/ui#testimonial-card');
    const card = page.locator(cards).first();
    await expect(card.locator('blockquote')).toContainText('Demo quote about a project');
    await expect(card).toContainText('Demo Person');
    await expect(card).toContainText('Demo Role, Demo Company');
    await expect(card).toContainText('Rated 5 out of 5 · Clutch review');
  });

  test('has nothing to tab to', async ({ page }) => {
    await page.goto('/_dev/ui#testimonial-card');
    expect(await page.locator(cards).first().locator('a, button, [tabindex]').count()).toBe(0);
  });
});
