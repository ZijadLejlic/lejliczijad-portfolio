import { expect, test, type Page } from '@playwright/test';

import { withFxOff } from '../fixtures/fx-off';
import { NO_TAB_TO_LINKS, tabKey, tabReachesLinks } from '../fixtures/keyboard';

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
  await expect(page.getByRole('checkbox', { name: 'Pause logo animation' })).toBeHidden();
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

  test('stops while a logo has keyboard focus', async ({ page, browserName }) => {
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    await page.goto(withFxOff('/'));
    const link = page.getByRole('list', { name: 'Clients' }).getByRole('link').first();
    await page.locator('#hero-title').evaluate((title) => {
      const links = title.closest('section')?.querySelectorAll('a');
      links?.[links.length - 1]?.focus();
    });
    await expect(async () => {
      await page.keyboard.press(tabKey(browserName));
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

  for (const { path, label } of [
    { path: '/', label: 'Pause logo animation' },
    { path: '/bs', label: 'Pauziraj animaciju logotipa' },
  ]) {
    test(`keeps manual pause independent of visibility on ${path}`, async ({ page }) => {
      await page.goto(withFxOff(path));
      const ring = page.locator(RING);
      const pause = page.getByRole('checkbox', { name: label });
      const states = () =>
        ring.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .filter((animation) => animation instanceof CSSAnimation)
            .map((animation) => animation.playState),
        );
      await page.locator('footer').scrollIntoViewIfNeeded();
      await expect(ring).toHaveAttribute('data-client-auto-paused', '');
      await ring.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      await expect(ring).not.toHaveAttribute('data-client-auto-paused', '');
      await expect.poll(async () => [...new Set(await states())]).toEqual(['running']);

      await pause.focus();
      await page.keyboard.press('Space');
      await expect(pause).toBeChecked();
      await expect.poll(async () => [...new Set(await states())]).toEqual(['paused']);
      await page.locator('footer').scrollIntoViewIfNeeded();
      await expect(ring).toHaveAttribute('data-client-auto-paused', '');
      await ring.scrollIntoViewIfNeeded();
      await expect(ring).not.toHaveAttribute('data-client-auto-paused', '');
      await expect(pause).toBeChecked();
      await expect.poll(async () => [...new Set(await states())]).toEqual(['paused']);
      await pause.focus();
      await page.keyboard.press('Space');
      await expect(pause).not.toBeChecked();
      await page.mouse.move(0, 0);
      await expect.poll(async () => [...new Set(await states())]).toEqual(['running']);
    });
  }

  test.describe('no JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('the native checkbox pauses and resumes the CSS orbit', async ({ page }) => {
      await page.goto(withFxOff('/'));
      const ring = page.locator(RING);
      const pause = page.getByRole('checkbox', { name: 'Pause logo animation' });
      await pause.check();
      await page.mouse.move(0, 0);
      await expect(ring.locator('li').first()).toHaveCSS('animation-play-state', 'paused');
      await pause.uncheck();
      await page.mouse.move(0, 0);
      await expect(ring.locator('li').first()).toHaveCSS('animation-play-state', 'running');
    });
  });

  for (const { width, height, limit, path } of [
    { width: 320, height: 568, limit: 308, path: '/' },
    { width: 320, height: 568, limit: 308, path: '/bs' },
    { width: 360, height: 640, limit: 308, path: '/' },
    { width: 375, height: 812, limit: 345, path: '/' },
    { width: 375, height: 812, limit: 345, path: '/bs' },
    { width: 768, height: 1024, limit: 535, path: '/' },
    { width: 1280, height: 800, limit: 420, path: '/' },
  ]) {
    test(`keeps the ring compact and logos visible at ${width}px on ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(withFxOff(path));
      const ring = page.locator(RING);
      await ring.scrollIntoViewIfNeeded();
      const box = await ring.boundingBox();
      expect(box?.height).toBeLessThanOrEqual(limit);
      const images = await ring.locator('img').evaluateAll((logos) =>
        logos.map((logo) => ({
          opacity: Number(getComputedStyle(logo).opacity),
          width: logo.getBoundingClientRect().width,
          plate: getComputedStyle(logo.parentElement ?? logo).backgroundColor,
        })),
      );
      expect(images).toHaveLength(NAMES.length);
      for (const image of images) {
        expect(image.opacity).toBe(1);
        expect(image.width).toBeGreaterThanOrEqual(45);
        expect(image.plate).toBe('rgb(5, 5, 7)');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      // Each logo sits on an opaque plate, so an overlap would hide part of its neighbour.
      const overlaps = await ring.evaluate((element) => {
        const animations = element
          .getAnimations({ subtree: true })
          .filter((animation) => animation instanceof CSSAnimation);
        const starts = animations.map((animation) => Number(animation.currentTime));
        const lap = 2 * Number(animations[0]?.effect?.getTiming().duration);
        const positions = 64;
        const found = new Set<string>();
        for (let step = 0; step < positions; step++) {
          animations.forEach((animation, i) => {
            animation.currentTime = (starts[i] ?? 0) + (step * lap) / positions;
          });
          const logos = [...element.querySelectorAll('img')].map((logo) => ({
            name: logo.alt,
            box: logo.getBoundingClientRect(),
          }));
          logos.forEach((a, i) => {
            for (const b of logos.slice(i + 1)) {
              const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
              const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
              if (x > 1 && y > 1) found.add(`${a.name} / ${b.name}`);
            }
          });
        }
        return { lap, pairs: [...found] };
      });
      expect(overlaps).toEqual({ lap: 64_000, pairs: [] });
    });
  }
});
