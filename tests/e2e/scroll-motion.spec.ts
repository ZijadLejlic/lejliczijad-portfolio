import { expect, test, type Page } from '@playwright/test';

import { withFxOff } from '../fixtures/fx-off';

// Scroll animations (P1.HOME.11). These tests turn motion on themselves; every other spec runs
// with reduced motion (tests/fixtures/stable.ts), where nothing here may hide anything.

const GSAP_CHUNK = /motion-gsap|\/gsap/;
const STATE = 'data-reveal-state';

function trackGsap(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (GSAP_CHUNK.test(request.url())) urls.push(request.url());
  });
  return urls;
}

/** Every [data-reveal] element that sat on the first screen when the page loaded. */
async function aboveFoldStates(page: Page): Promise<(string | null)[]> {
  return page.evaluate((state) => {
    return [...document.querySelectorAll('[data-reveal]')]
      .filter((element) => element.getBoundingClientRect().top < window.innerHeight)
      .map((element) => element.getAttribute(state));
  }, STATE);
}

test.describe('scroll motion with motion allowed', () => {
  // Desktop projects get a laptop screen; phone projects keep their own screen. A 1280 px viewport
  // on an emulated iPhone (scale factor 3) is no real device and renders 3840x2400 px frames,
  // which a loaded CI runner cannot paint fast enough for GSAP's frame-driven ScrollTrigger.
  test.use({
    viewport: async ({ isMobile, viewport }, use) => {
      await use(isMobile ? viewport : { width: 1280, height: 800 });
    },
    reducedMotion: 'no-preference',
  });

  test('hides only below-fold content, then reveals it in place', async ({ page }) => {
    await page.goto(withFxOff('/contact'));
    const info = page.locator('#contact-info-title');
    await expect(info).toHaveAttribute(STATE, 'pending');
    expect(await aboveFoldStates(page)).not.toContain('pending');

    // Split into words while it waits; the heading keeps its accessible name.
    await expect(info).toHaveAttribute('aria-label', 'Contact details');

    await info.scrollIntoViewIfNeeded();
    await expect(info).toHaveAttribute(STATE, 'done', { timeout: 3000 });
    // Plain text again, with no inline styles or aria-label stand-in left behind.
    await expect(info).not.toHaveAttribute('aria-label', /./);
    expect(await info.evaluate((element) => element.children.length)).toBe(0);
    await expect(info).toHaveText('Contact details');

    const grid = page.locator('.contact-info');
    await expect(grid).toHaveAttribute(STATE, 'done', { timeout: 3000 });
    const styles = await grid.evaluate((element) =>
      [...element.children].map((child) => (child as HTMLElement).style.cssText),
    );
    expect(styles.every((style) => style === '')).toBe(true);
  });

  test('finishes a skipped entrance without waiting for the stagger', async ({ page }) => {
    await page.goto(withFxOff('/contact'));
    const info = page.locator('#contact-info-title');
    await expect(info).toHaveAttribute(STATE, 'pending');
    const result = await info.evaluate(async (heading, state) => {
      heading.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      return [heading.getAttribute(state), heading.children.length];
    }, STATE);
    expect(result).toEqual(['done', 0]);
  });

  test('shows text when the scroll settles just inside the viewport', async ({ page }) => {
    await page.goto(withFxOff('/contact'));
    const info = page.locator('#contact-info-title');
    await expect(info).toHaveAttribute(STATE, 'pending');
    await info.evaluate((heading) => {
      window.scrollBy({
        top: heading.getBoundingClientRect().top - window.innerHeight * 0.94,
        behavior: 'instant',
      });
    });
    await expect(info).toHaveAttribute(STATE, 'done');
    await expect(info).toHaveText('Contact details');
  });

  test('shows a focused project immediately, even with scrolling prevented', async ({ page }) => {
    await page.goto(withFxOff('/'));
    const project = page.locator('[data-selected-work] a').last();
    const copy = project.locator('[data-reveal]');
    await expect(copy).toHaveAttribute(STATE, 'pending');
    const opacity = await project.evaluate((link) => {
      link.focus({ preventScroll: true });
      const label = link.querySelector('[data-reveal]');
      return label && getComputedStyle(label).opacity;
    });
    expect(opacity).toBe('1');
    await expect(copy).toHaveAttribute(STATE, 'done');
  });

  test('leaves all Home reveals readable after jumping down and back', async ({ page }) => {
    await page.goto(withFxOff('/bs'));
    await expect(page.locator('#final-cta-title')).toHaveAttribute(STATE, 'pending');
    const pending = await page.evaluate(async () => {
      const frame = () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      await frame();
      window.scrollTo({ top: 0, behavior: 'instant' });
      await frame();
      return [...document.querySelectorAll('main [data-reveal-state="pending"]')]
        .filter((element) => element.id !== 'final-cta-title')
        .map((element) => element.id || element.className);
    });
    expect(pending).toEqual([]);
    await expect(page.locator('#final-cta-title')).toHaveAttribute(STATE, 'done');
  });

  test('respects motion changes from an initially reduced page and cleans up on reversal', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(withFxOff('/contact'));
    const heading = page.locator('#contact-info-title');
    await expect(heading).not.toHaveAttribute(STATE);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(heading).toHaveAttribute(STATE, 'pending');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(heading).not.toHaveAttribute(STATE);
    await expect(heading.locator(':scope > *')).toHaveCount(0);
    await expect(heading).toHaveCSS('opacity', '1');
  });

  test('plays the whole reveal when the visitor scrolls normally', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse wheel');
    await page.goto(withFxOff('/contact'));
    const info = page.locator('#contact-info-title');
    await expect(info).toHaveAttribute(STATE, 'pending');
    // From the first visible change to the end: a cut reveal is much shorter than its 0.32 s.
    const duration = info.evaluate(
      (heading, state) =>
        new Promise<number>((resolve) => {
          let start = 0;
          const tick = (now: number): void => {
            const word = heading.firstElementChild;
            if (!start && word && Number(getComputedStyle(word).opacity) > 0) start = now;
            if (heading.getAttribute(state) === 'done') resolve(start ? now - start : 0);
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
      STATE,
    );
    await page.mouse.move(640, 400);
    for (let step = 0; step < 60; step += 1) {
      if ((await info.getAttribute(STATE)) === 'done') break;
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(50);
    }
    expect(await duration).toBeGreaterThan(250);
  });

  test('reveals on the next page after a client-side navigation', async ({ page }) => {
    await page.goto(withFxOff('/contact'));
    await expect(page.locator('#contact-info-title')).toHaveAttribute(STATE, 'pending');

    await page.locator('.site-header a[href="/"]').first().click();
    await expect(page).toHaveURL(/\/$|\/\?/);
    // The call buttons also point to /contact, but they open the calendar.
    await page.locator('a[href="/contact"]:not([data-cal-embed]):visible').first().click();
    await expect(page).toHaveURL(/\/contact/);

    const info = page.locator('#contact-info-title');
    await expect(info).toHaveAttribute(STATE, 'pending');
    await info.scrollIntoViewIfNeeded();
    await expect(info).toHaveAttribute(STATE, 'done', { timeout: 3000 });
  });

  test('moves the hero copy up as the hero scrolls away, and back', async ({ page, isMobile }) => {
    await page.goto(withFxOff('/'));
    const copy = page.locator('.hero__copy');
    // Wait until GSAP is running on the page (the final CTA is a pending reveal).
    await expect(page.locator('#final-cta-title')).toHaveAttribute(STATE, 'pending');

    const shift = () =>
      copy.evaluate((element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).m42);
    expect(await shift()).toBe(0);

    await page.evaluate(() => window.scrollTo(0, 400));
    if (isMobile) {
      // A finger scrolls ahead of our frames, so there the copy just scrolls with the page.
      await page.waitForTimeout(500);
      expect(await shift()).toBe(0);
      return;
    }
    await expect.poll(shift).toBeLessThan(-10);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(shift).toBe(0);
  });
});

test.describe('scroll motion with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('never loads GSAP and hides nothing', async ({ page }) => {
    const gsap = trackGsap(page);
    await page.goto(withFxOff('/contact'));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);

    expect(gsap).toEqual([]);
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll('[data-reveal]')].filter(
          (element) =>
            element.hasAttribute('data-reveal-state') || getComputedStyle(element).opacity !== '1',
        ).length,
    );
    expect(hidden).toBe(0);
  });
});

test.describe('scroll motion without JavaScript', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'no-preference' });

  test('shows every animated element', async ({ page }) => {
    await page.goto(withFxOff('/contact'));
    const opacities = await page
      .locator('[data-reveal]')
      .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).opacity));
    expect(opacities.length).toBeGreaterThan(0);
    expect(opacities.every((opacity) => opacity === '1')).toBe(true);
  });
});
