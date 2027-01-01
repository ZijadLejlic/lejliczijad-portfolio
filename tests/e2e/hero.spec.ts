import { expect, test } from '../fixtures/stable';

// P1.HOME.02: the Home hero renders its copy and CTAs, fits every width, and the head's anchor
// stays decorative. The FX itself is off here (?fx=off); the head is checked by hand.
test.describe('Home hero', () => {
  test('shows the H1, lead and CTAs', async ({ page }) => {
    await page.goto('/');
    const hero = page.getByRole('region', {
      name: 'Custom software for businesses that outgrew spreadsheets.',
    });

    await expect(hero.getByRole('heading', { level: 1 })).toHaveText(
      'Custom software for businesses that outgrew spreadsheets.',
    );
    await expect(hero.locator('.hero__lead')).toHaveText(
      'I design and build web apps and websites that replace paper, Excel and chat threads. One developer, from first call to launch.',
    );
    await expect(hero.getByRole('link', { name: 'Book a call' })).toHaveAttribute(
      'href',
      '/contact',
    );
    await expect(page).toHaveTitle('Zijad Lejlić — Full-Stack Developer for Web Apps & Websites');
  });

  test('View work jumps to the projects, with their title in view', async ({ page }) => {
    for (const [width, height] of [
      [390, 664],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.locator('.hero').getByRole('link', { name: 'View work' }).click();
      await expect(page).toHaveURL(/#selected-work$/);
      await expect(page.getByRole('heading', { name: 'Selected work' })).toBeInViewport({
        ratio: 1,
      });
      await expect(page.locator('[data-selected-work] h3 a').first()).toBeInViewport();
    }
  });

  // P5.UP.01: the smallest phone screens in use, browser bars included.
  test('keeps both buttons on the first screen of a phone', async ({ page }) => {
    for (const [width, height] of [
      [390, 664],
      [375, 667],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      for (const name of ['View work', 'Book a call']) {
        await expect(page.locator('.hero').getByRole('link', { name })).toBeInViewport({
          ratio: 1,
        });
      }
    }
  });

  // P6.REF.24: the translated lead and buttons have different intrinsic widths/heights. Wait for
  // the actual fonts, and check the entire rectangle, not just whether the CTA can be scrolled to.
  for (const path of ['/', '/bs'] as const) {
    test(`fits the portrait hero and both CTAs at target sizes (${path})`, async ({ page }) => {
      for (const [width, height] of [
        [320, 568],
        [360, 640],
        [360, 800],
        [375, 667],
        [390, 664],
        [390, 844],
        [393, 852],
        [430, 932],
        [768, 1024],
        [1024, 768],
      ] as const) {
        const size = `${path} ${width}×${height}`;
        await page.setViewportSize({ width, height });
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);

        const hero = page.locator('.hero');
        const face = hero.locator('[data-fx-face]');
        await expect(face, size).toHaveCSS('background-image', /head-poster/);
        await expect(hero.locator('#hero-title'), size).toBeInViewport({ ratio: 1 });
        await expect(hero.locator('.hero__lead'), size).toBeInViewport({ ratio: 1 });
        const buttons = hero.locator('.hero__actions a');
        await expect(buttons, size).toHaveCount(2);
        for (const button of await buttons.all()) {
          await expect(button, size).toBeInViewport({ ratio: 1 });
          const box = await button.boundingBox();
          expect(box?.height, size).toBeGreaterThanOrEqual(44);
        }

        const layout = await hero.evaluate((element) => {
          const bounds = (selector: string) =>
            element.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
          const faceBox = bounds('[data-fx-face]');
          const title = bounds('#hero-title');
          const header = document.querySelector('header')?.getBoundingClientRect();
          return {
            faceTop: faceBox.top,
            faceBottom: faceBox.bottom,
            faceHeight: faceBox.height,
            titleTop: title.top,
            headerBottom: header?.bottom ?? 0,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            outside: [
              ...element.querySelectorAll(
                '.hero__copy, .hero__title, .hero__lead, .hero__actions a',
              ),
            ].some(
              (child) =>
                child.getBoundingClientRect().left < 0 ||
                child.getBoundingClientRect().right > innerWidth + 0.5,
            ),
          };
        });
        expect(layout.overflow, size).toBeLessThanOrEqual(0);
        expect(layout.outside, size).toBe(false);
        if (width < 768) {
          expect(layout.faceHeight, size).toBeGreaterThanOrEqual(96);
          expect(layout.faceTop, size).toBeGreaterThanOrEqual(layout.headerBottom - 0.5);
          expect(layout.faceBottom, size).toBeLessThanOrEqual(layout.titleTop);
        }
      }
    });

    test(`reflows on viewport height changes and phone rotation (${path})`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const hero = page.locator('.hero');
      for (const [width, height] of [
        [390, 664],
        [844, 390],
        [667, 375],
        [568, 320],
        [390, 844],
      ] as const) {
        await page.setViewportSize({ width, height });
        const layout = await hero.evaluate((element) => {
          const bounds = (selector: string) =>
            element.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
          const face = bounds('[data-fx-face]');
          const copy = bounds('.hero__copy');
          const heroBox = element.getBoundingClientRect();
          return {
            separate:
              face.right <= copy.left + 0.5 ||
              face.left >= copy.right - 0.5 ||
              face.bottom <= copy.top + 0.5,
            fits: copy.bottom <= heroBox.bottom + 0.5 && face.bottom <= heroBox.bottom + 0.5,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        expect(layout.separate, `${width}×${height}`).toBe(true);
        expect(layout.fits, `${width}×${height}`).toBe(true);
        expect(layout.overflow, `${width}×${height}`).toBeLessThanOrEqual(0);
        if (width < height || width >= 844) {
          for (const button of await hero.locator('.hero__actions a').all()) {
            await expect(button).toBeInViewport({ ratio: 1 });
          }
        }
      }
    });
  }

  test('fills in the live local clock', async ({ page }) => {
    // The corner labels show from the tablet up (P1.FACE.16).
    await page.setViewportSize({ width: 1280, height: 800 });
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

  // P1.FACE.13, P1.FACE.16: on a phone the head's box is the free row between the header and the H1,
  // so the head can never overlap the logo or the H1, and it is not dimmed. Layout only (the FX is
  // off), so it runs everywhere.
  test('puts the phone head between the header and the H1, undimmed', async ({ page }) => {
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
        const header = document.querySelector('body > header, header');
        const title = document.querySelector('#hero-title');
        if (!anchor || !header || !title) return null;
        const box = anchor.getBoundingClientRect();
        return {
          anchorTop: box.top,
          anchorBottom: box.bottom,
          anchorHeight: box.height,
          headerBottom: header.getBoundingClientRect().bottom,
          titleTop: title.getBoundingClientRect().top,
          titleBottom: title.getBoundingClientRect().bottom,
          dim: Number(getComputedStyle(anchor).getPropertyValue('--fx-face-dim')),
        };
      });
      expect(layout, `${width}px`).not.toBeNull();
      if (!layout) continue;
      expect(layout.anchorTop, `below the header at ${width}px`).toBeGreaterThanOrEqual(
        layout.headerBottom - 0.5,
      );
      expect(layout.anchorBottom, `above the H1 at ${width}px`).toBeLessThanOrEqual(
        layout.titleTop,
      );
      // Big enough to read as a face, and the H1 still on the first screen.
      expect(layout.anchorHeight, `head box at ${width}px`).toBeGreaterThanOrEqual(height * 0.23);
      expect(
        layout.titleBottom,
        `H1 on the first screen at ${width}x${height}`,
      ).toBeLessThanOrEqual(height);
      expect(layout.dim).toBe(0);
    }
  });

  // P1.FACE.16: from the tablet up the head's box stays below the corner labels; from the desktop
  // up the badge stands level with the buttons.
  test('keeps the head clear of the labels and the badge level with the buttons', async ({
    page,
  }) => {
    for (const [width, height] of [
      [768, 1024],
      [1024, 768],
      [1280, 800],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const layout = await page.evaluate(() => {
        const box = (selector: string) =>
          document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
        const middle = (rect: DOMRect) => rect.top + rect.height / 2;
        return {
          labelsBottom: box('.hero__top').bottom,
          // The head fills 92 % of the box, centred (FACE_ANCHOR_FILL).
          headTop: box('[data-fx-face]').top + box('[data-fx-face]').height * 0.04,
          badgeOffset: middle(box('.hero__meta')) - middle(box('.hero__actions')),
        };
      });
      expect(layout.headTop, `${width}px`).toBeGreaterThanOrEqual(layout.labelsBottom);
      if (width >= 1024) expect(Math.abs(layout.badgeOffset), `${width}px`).toBeLessThanOrEqual(2);
    }
  });

  test('shows all hero content without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 320, height: 568 },
    });
    const page = await context.newPage();
    try {
      for (const path of ['/', '/bs']) {
        await page.goto(path);
        const hero = page.locator('.hero');
        await expect(hero.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(hero.locator('.hero__lead')).toBeVisible();
        await expect(hero.locator('[data-fx-face]')).toHaveCSS('background-image', /head-poster/);
        for (const button of await hero.locator('.hero__actions a').all()) {
          // Without JS the navigation is expanded in the header; a vertical scroll is legitimate.
          await button.scrollIntoViewIfNeeded();
          await expect(button).toBeInViewport({ ratio: 1 });
        }
        await expect(hero.locator('[data-local-clock]')).toBeHidden();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          await page.evaluate(() => document.documentElement.clientWidth),
        );
      }
    } finally {
      await context.close();
    }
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
