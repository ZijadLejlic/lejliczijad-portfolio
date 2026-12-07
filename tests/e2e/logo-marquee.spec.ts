import { expect, test } from '../fixtures/stable';

// LogoMarquee (P1.DS.16) on the component gallery. The stable fixture runs with reduced motion, so
// the moving strip is tested after switching it to no-preference.
const many = '[data-demo-group="many"]';
const few = '[data-demo-group="few"]';

test.describe('LogoMarquee, moving', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('loops by exactly one group, so the restart cannot be seen', async ({ page }) => {
    await page.goto('/_dev/ui#logo-marquee');
    for (const selector of [many, few]) {
      const m = await page.locator(selector).evaluate((root) => {
        const groups = root.querySelectorAll<HTMLElement>('.logo-marquee__group');
        const [a, b] = groups;
        const firstA = a?.querySelector<HTMLElement>('.logo-marquee__item');
        const firstB = b?.querySelector<HTMLElement>('.logo-marquee__item');
        const track = root.querySelector<HTMLElement>('.logo-marquee__track');
        return {
          groupWidth: a?.getBoundingClientRect().width ?? 0,
          trackWidth: track?.getBoundingClientRect().width ?? 0,
          seam:
            (firstB?.getBoundingClientRect().left ?? 0) -
            (firstA?.getBoundingClientRect().left ?? 0),
          rootWidth: root.getBoundingClientRect().width,
          animation: getComputedStyle(track as Element).animationName,
        };
      });
      expect(m.animation).toBe('logo-marquee-scroll');
      // The track is two groups; moving it by -50% moves it by one group.
      expect(m.trackWidth).toBeCloseTo(m.groupWidth * 2, 0);
      // The copy starts exactly one group after the original: the end state equals the start.
      expect(m.seam).toBeCloseTo(m.groupWidth, 0);
      // Even two logos fill the strip, so there is never an empty stretch.
      expect(m.groupWidth).toBeGreaterThanOrEqual(m.rootWidth - 1);
    }
  });

  test('actually moves', async ({ page }) => {
    await page.goto('/_dev/ui#logo-marquee');
    const track = page.locator(`${many} .logo-marquee__track`);
    const read = () => track.evaluate((el) => getComputedStyle(el).transform);
    const first = await read();
    await page.waitForTimeout(400);
    expect(await read()).not.toBe(first);
  });

  test('pauses on hover', async ({ page, isMobile }) => {
    test.skip(isMobile, 'no hover on touch devices');
    await page.goto('/_dev/ui#logo-marquee');
    const track = page.locator(`${many} .logo-marquee__track`);
    await expect(track).toHaveCSS('animation-play-state', 'running');
    await page.locator(many).hover();
    await expect(track).toHaveCSS('animation-play-state', 'paused');
    await page.mouse.move(0, 0);
    await expect(track).toHaveCSS('animation-play-state', 'running');
  });

  test('pauses on keyboard focus of a linked logo', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard path');
    await page.goto('/_dev/ui#logo-marquee');
    const track = page.locator(`${many} .logo-marquee__track`);
    const link = page.locator(`${many} a.logo-marquee__link`);
    await link.focus();
    await expect(link).toBeFocused();
    await expect(track).toHaveCSS('animation-play-state', 'paused');
  });

  test('keeps the copy out of the tab order and the accessibility tree', async ({ page }) => {
    await page.goto('/_dev/ui#logo-marquee');
    const copy = page.locator(`${many} .logo-marquee__group--copy`);
    await expect(copy).toHaveAttribute('aria-hidden', 'true');
    await expect(copy).toHaveAttribute('inert', '');
    await expect(copy.locator('a')).toHaveCount(0);
    await expect(page.locator(`${many} ul[aria-label]`).getByRole('listitem')).toHaveCount(6);
  });
});

test.describe('LogoMarquee, reduced motion', () => {
  test('is a static wrapped row without the copy', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/_dev/ui#logo-marquee');
    const track = page.locator(`${many} .logo-marquee__track`);
    await expect(track).toHaveCSS('animation-name', 'none');
    await expect(page.locator(`${many} .logo-marquee__group--copy`)).toBeHidden();

    // Every logo is fully inside the strip: nothing is clipped or off to the side.
    const outside = await page.locator(many).evaluate((root) => {
      const box = root.getBoundingClientRect();
      return [...root.querySelectorAll('.logo-marquee__group:not(.logo-marquee__group--copy) img')]
        .map((img) => img.getBoundingClientRect())
        .filter((r) => r.left < box.left - 1 || r.right > box.right + 1).length;
    });
    expect(outside).toBe(0);
  });
});

test('never makes the page wider, even on a small phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/_dev/ui#logo-marquee');
  const overflow = await page.evaluate(() =>
    Math.max(
      ...[...document.querySelectorAll('[data-demo="logo-marquee"] .logo-marquee')].map(
        (el) => el.getBoundingClientRect().right - document.documentElement.clientWidth,
      ),
    ),
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
