import { expect, test, type Page } from '@playwright/test';

import { withFxOff } from '../fixtures/fx-off';

// Home Clients (P1.HOME.04): logos on a ring, moved by CSS only.
const RING = '[data-orbit="clients"]';
const NAMES = [
  'PZU Avicena',
  'Karamujić Petrol',
  'Limont',
  'APS Aluminium',
  'KP Bau',
  'Rezervacija',
  'Promax Home',
  'Avicena Aligner',
];

/** Every logo's place on the ring, as x and y in radii of the ring (y down). */
const places = (page: Page): Promise<{ x: number; y: number }[]> =>
  page.locator(RING).evaluate((ring) => {
    const box = ring.getBoundingClientRect();
    return [...ring.querySelectorAll('[data-client]')].map((item) => {
      const across = item.getBoundingClientRect();
      const inner = item.firstElementChild?.getBoundingClientRect() ?? across;
      return {
        x:
          (across.left + across.width / 2 - box.left - box.width / 2) /
          ((box.width - across.width) / 2),
        y:
          (inner.top + inner.height / 2 - box.top - box.height / 2) /
          ((box.height - across.height) / 2),
      };
    });
  });

test('names every client and links to the case study', async ({ page }) => {
  await page.goto(withFxOff('/'));
  await expect(
    page.locator(RING).getByText('Pick a logo to see the work.', { exact: false }),
  ).toHaveCount(0);
  const links = page.getByRole('list', { name: 'Clients' }).getByRole('link');
  await expect(links).toHaveCount(NAMES.length);
  for (const [i, name] of NAMES.entries()) await expect(links.nth(i)).toHaveAccessibleName(name);
  await expect(links.nth(2)).toHaveAttribute('href', '/work/limont');
});

test('stands still in rows with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(withFxOff('/'));
  const running = await page
    .locator(RING)
    .evaluate((ring) => ring.getAnimations({ subtree: true }).length);
  expect(running).toBe(0);
  const copy = await page.locator('#clients-title').boundingBox();
  const list = await page.getByRole('list', { name: 'Clients' }).boundingBox();
  if (!copy || !list) throw new Error('Missing clients layout');
  expect(list.y).toBeGreaterThan(copy.y + copy.height);
});

test.describe('ring', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('spreads the logos evenly on the ring', async ({ page }) => {
    await page.goto(withFxOff('/'));
    await page.locator(RING).scrollIntoViewIfNeeded();
    const ring = await places(page);
    const angles = ring.map(({ x, y }) => Math.atan2(y, x));
    for (const [i, { x, y }] of ring.entries()) {
      expect(Math.hypot(x, y)).toBeCloseTo(1, 1);
      const next = angles[(i + 1) % angles.length] ?? 0;
      const step = (next - (angles[i] ?? 0) + 4 * Math.PI) % (2 * Math.PI);
      expect(step).toBeCloseTo((2 * Math.PI) / ring.length, 1);
    }
  });

  test('stops while a logo has keyboard focus', async ({ page }) => {
    await page.goto(withFxOff('/'));
    const link = page.getByRole('list', { name: 'Clients' }).getByRole('link').first();
    await page.locator('#hero-title').evaluate((title) => {
      const links = title.closest('section')?.querySelectorAll('a');
      links?.[links.length - 1]?.focus();
    });
    await expect(async () => {
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused({ timeout: 100 });
    }).toPass();
    const states = await page.locator(RING).evaluate((ring) =>
      ring
        .getAnimations({ subtree: true })
        .filter((animation) => animation instanceof CSSAnimation)
        .map((animation) => animation.playState),
    );
    expect(states.length).toBeGreaterThan(0);
    expect(new Set(states)).toEqual(new Set(['paused']));
    for (const item of await page.locator(RING).locator('li').all()) {
      await expect(item).toHaveCSS('opacity', '1');
    }
  });

  test('pauses over the ring itself, not just a logo, and resumes on exit', async ({ page }) => {
    await page.goto(withFxOff('/'));
    test.skip(
      !(await page.evaluate(() => matchMedia('(hover: hover)').matches)),
      'Hover devices only',
    );
    const ring = page.locator(RING);
    await ring.scrollIntoViewIfNeeded();
    await ring.locator('#clients-title').hover();
    const states = () =>
      ring.evaluate((element) =>
        element
          .getAnimations({ subtree: true })
          .filter((animation) => animation instanceof CSSAnimation)
          .map((animation) => animation.playState),
      );
    expect((await states()).length).toBeGreaterThan(0);
    await expect.poll(async () => [...new Set(await states())]).toEqual(['paused']);
    await page.mouse.move(0, 0);
    await expect.poll(async () => [...new Set(await states())]).toEqual(['running']);
  });

  for (const { width, height, limit } of [
    { width: 375, height: 812, limit: 400 },
    { width: 1280, height: 800, limit: 480 },
  ]) {
    test(`keeps the ring compact and logos visible at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(withFxOff('/'));
      const ring = page.locator(RING);
      await ring.scrollIntoViewIfNeeded();
      const box = await ring.boundingBox();
      expect(box?.height).toBeLessThanOrEqual(limit);
      const images = await ring.locator('img').evaluateAll((logos) =>
        logos.map((logo) => ({
          opacity: Number(getComputedStyle(logo).opacity),
          width: logo.getBoundingClientRect().width,
        })),
      );
      expect(images).toHaveLength(NAMES.length);
      for (const image of images) {
        expect(image.opacity).toBeGreaterThanOrEqual(0.85);
        expect(image.width).toBeGreaterThan(0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    });
  }
});
