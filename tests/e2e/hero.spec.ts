import { expect, test } from '../fixtures/stable';

// P1.HOME.02: the Home hero renders its copy and CTAs, fits every width, and the head's anchor
// stays decorative. The FX itself is off here (?fx=off); the head is checked by hand.
test.describe('Home hero', () => {
  test('shows the H1, lead and CTAs', async ({ page }) => {
    await page.goto('/');
    const hero = page.getByRole('region', { name: 'One developer. The whole product.' });

    await expect(hero.getByRole('heading', { level: 1 })).toHaveText(
      'One developer. The whole product.',
    );
    await expect(hero.getByRole('link', { name: 'Book a call' })).toHaveAttribute(
      'href',
      '/contact',
    );
    await expect(hero.getByRole('link', { name: 'View work' })).toHaveAttribute('href', '/work');
    await expect(page).toHaveTitle('Zijad Lejlić — Full-Stack Developer for Web Apps & Websites');
  });

  test('fills in the live local clock', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-15T13:05:00Z'));
    await page.goto('/');
    const clock = page.locator('.hero [data-local-clock]');
    await expect(clock).toBeVisible();
    await expect(clock.locator('[data-local-time]')).toHaveText('14:05');
    await expect(clock.locator('[data-local-zone]')).toHaveText('CET');
  });

  test('keeps the face anchor out of the accessibility tree and the tab order', async ({
    page,
  }) => {
    await page.goto('/');
    const anchor = page.locator('[data-fx-face]');
    await expect(anchor).toHaveAttribute('aria-hidden', 'true');
    await expect(anchor).toBeEmpty();
  });

  test('does not scroll sideways and keeps the copy inside the margins', async ({ page }) => {
    for (const width of [320, 375, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const result = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        outside: Array.from(document.querySelectorAll('.hero *'))
          .filter((element) => !element.closest('[data-fx-face]'))
          .filter((element) => element.getBoundingClientRect().right > innerWidth + 0.5).length,
      }));
      expect(result.overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
      expect(result.outside, `elements past the edge at ${width}px`).toBe(0);
    }
  });

  // P1.FACE.13: on a phone the head's box is the free row between the corner labels and the H1, so
  // the head can never overlap the H1; it is not dimmed, sits in the eye of the vortex and quiets
  // the vortex. Layout only (the FX is off), so it runs everywhere.
  test('puts the phone head above the H1, undimmed', async ({ page }) => {
    for (const [width, height] of [
      [360, 800],
      [375, 812],
      [414, 896],
      [360, 640],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const layout = await page.evaluate(() => {
        const anchor = document.querySelector('[data-fx-face]');
        const top = document.querySelector('.hero__top');
        const title = document.querySelector('#hero-title');
        if (!anchor || !top || !title) return null;
        const style = getComputedStyle(anchor);
        const box = anchor.getBoundingClientRect();
        return {
          anchorTop: box.top,
          anchorBottom: box.bottom,
          anchorHeight: box.height,
          labelsBottom: top.getBoundingClientRect().bottom,
          titleTop: title.getBoundingClientRect().top,
          titleBottom: title.getBoundingClientRect().bottom,
          // Numbers: the CSS may be minified (`.45`).
          dim: Number(style.getPropertyValue('--fx-face-dim')),
          vortex: Number(style.getPropertyValue('--fx-face-vortex')),
          quiet: Number(style.getPropertyValue('--fx-face-vortex-quiet')),
        };
      });
      expect(layout, `${width}px`).not.toBeNull();
      if (!layout) continue;
      expect(layout.anchorTop, `below the labels at ${width}px`).toBeGreaterThanOrEqual(
        layout.labelsBottom,
      );
      expect(layout.anchorBottom, `above the H1 at ${width}px`).toBeLessThanOrEqual(
        layout.titleTop,
      );
      // Big enough to read as a face, and the H1 still on the first screen.
      expect(layout.anchorHeight, `head box at ${width}px`).toBeGreaterThanOrEqual(height * 0.29);
      expect(layout.titleBottom, `H1 on the first screen at ${width}px`).toBeLessThanOrEqual(
        height,
      );
      expect(layout).toMatchObject({ dim: 0, vortex: 1, quiet: 0.45 });
    }
  });

  test('keeps the vortex at full strength from the tablet up', async ({ page }) => {
    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const quiet = await page
        .locator('[data-fx-face]')
        .evaluate((anchor) => getComputedStyle(anchor).getPropertyValue('--fx-face-vortex-quiet'));
      expect(Number(quiet), `${width}px`).toBe(0);
    }
  });

  test('shows all hero content without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Book a call' })).toBeVisible();
    await expect(page.locator('.hero [data-local-clock]')).toBeHidden();
    await context.close();
  });
});

// P1.HOME.12: one JSON-LD script on Home, one @graph, every reference resolves.
test.describe('Home JSON-LD', () => {
  test('ships a single valid @graph with WebSite, Person and ProfessionalService', async ({
    page,
  }) => {
    await page.goto('/');
    const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(scripts).toHaveLength(1);

    const graph = JSON.parse(scripts[0] ?? '') as {
      '@context': string;
      '@graph': Array<Record<string, unknown>>;
    };
    expect(graph['@context']).toBe('https://schema.org');
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'ProfessionalService',
    ]);
    const ids = graph['@graph'].map((node) => node['@id']);
    expect(new Set(ids).size).toBe(ids.length);
    for (const ref of ['publisher', 'founder']) {
      const target = graph['@graph'].map((node) => node[ref]).find(Boolean) as { '@id': string };
      expect(ids).toContain(target['@id']);
    }
  });
});
