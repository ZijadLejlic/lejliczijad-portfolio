import { test, type Page } from '@playwright/test';

/** Step through intermediate frames even on mobile WebKit, which has no mouse wheel. */
export async function scrollHero(page: Page, pixels: number): Promise<void> {
  const touch = test.info().project.use.isMobile;
  const notch = 100 * Math.sign(pixels);
  for (let done = 0; Math.abs(done) < Math.abs(pixels); done += notch) {
    if (touch)
      await page.evaluate((dy) => window.scrollBy({ top: dy, behavior: 'instant' }), notch);
    else await page.mouse.wheel(0, notch);
    await page.waitForTimeout(16);
  }
}
