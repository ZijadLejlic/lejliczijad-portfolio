import { expect, test } from '../fixtures/stable';

// Full case study template (P1.WORK.03), rendered from demo fixtures at /_dev/case-study.
const PAGE = '/_dev/case-study';

test('renders all sections of a full case study in order', async ({ page }) => {
  await page.goto(PAGE);

  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(page.locator('main h1')).toHaveText('Demo Clinic: appointment system');
  const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(breadcrumb).toContainText('Work');
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('Demo Clinic');
  const outcome = page.locator('.case-study__outcome');
  await expect(outcome).toHaveText('Demo result sentence for the summary card.');
  expect(
    await outcome.evaluate((element) => {
      const cover = document.querySelector('.case-study__cover');
      return (
        cover !== null &&
        Boolean(element.compareDocumentPosition(cover) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
    }),
  ).toBe(true);
  const brief = page.locator('.brief');
  await expect(brief.locator('dt')).toHaveText(['Problem', 'Solution', 'Result']);
  await expect(brief.getByRole('link', { name: 'Book a free intro call' })).toHaveAttribute(
    'data-cal-embed',
    /^https:\/\/cal\.com\//,
  );
  await expect(page.getByRole('region', { name: 'Project summary' })).not.toContainText(
    'Demo result sentence for the summary card.',
  );
  await expect(page.getByRole('region', { name: 'Project summary' })).toContainText(
    'Web app development',
  );

  const sections = await page.locator('main h2').allTextContents();
  expect(sections.map((s) => s.trim())).toEqual([
    'The challenge',
    'Who uses it and how',
    'The solution',
    'Architecture',
    'Process',
    'Before and after',
    'Results',
    'Video walkthrough',
    "In the client's words",
    'Still tracking appointments on paper?',
    'Next project',
  ]);

  // Body text carries the FX shield like every other text block (P1.FX.12).
  await expect(page.locator('main h2').first()).toHaveAttribute('data-fx-shield', 'large');
  await expect(page.locator('main p', { hasText: 'how the client worked before' })).toHaveAttribute(
    'data-fx-shield',
    'accent',
  );
  // The testimonial is shielded as one block: quote, "Read original" and signature.
  await expect(page.locator('figure.quote')).toHaveAttribute('data-fx-shield', 'muted');
  await expect(page.getByRole('link', { name: /demo external link/ })).toHaveAttribute(
    'rel',
    /noopener/,
  );

  await expect(page.getByRole('link', { name: 'Demo Booking' })).toHaveAttribute(
    'href',
    '/work/demo-booking',
  );
  await expect(page.getByRole('link', { name: 'All projects' })).toHaveAttribute('href', '/work');
});

test('opens Architecture and Process on click, with the text always in the HTML', async ({
  page,
}) => {
  await page.goto(PAGE);
  const text = page.getByText('Demo paragraph on why the stack was chosen.');
  await expect(text).toHaveCount(1);
  await expect(text).toBeHidden();
  const summary = page.locator('summary', { hasText: 'Architecture' });
  await summary.click();
  await expect(text).toBeVisible();
  await summary.press('Enter');
  await expect(text).toBeHidden();

  const step = page.getByText('Demo step one: sketches.');
  await expect(step).toBeHidden();
  await page.locator('summary', { hasText: 'Process' }).press('Enter');
  await expect(step).toBeVisible();
});

// The cover (or the video poster made from it) is the mobile LCP (P3.PERF.12). If the preload and
// the <picture> ever disagree, the browser downloads two files and the page gets slower.
for (const path of [PAGE, '/_dev/case-study-short/video']) {
  test(`preloads exactly the hero image it shows on ${path}`, async ({ page }) => {
    await page.goto(path);
    const preload = page.locator('head link[rel="preload"][as="image"]');
    const source = page.getByRole('main').locator('picture source[type="image/avif"]').first();
    await expect(preload).toHaveCount(1);
    await expect(preload).toHaveAttribute('type', 'image/avif');
    await expect(preload).toHaveAttribute(
      'imagesrcset',
      (await source.getAttribute('srcset')) ?? '',
    );
    await expect(preload).toHaveAttribute('imagesizes', (await source.getAttribute('sizes')) ?? '');
  });
}

for (const width of [320, 375, 1280, 1920]) {
  test(`has no horizontal overflow at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

// Short case study template (P1.WORK.04), rendered from demo fixtures at /_dev/case-study-short/*.
test.describe('short case study', () => {
  test('website: hero, summary with live link, paragraphs, gallery, next project, no sections', async ({
    page,
  }) => {
    await page.goto('/_dev/case-study-short/site');

    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.locator('main h1')).toHaveText('Demo Shop: small website');
    const summary = page.getByRole('region', { name: 'Project summary' });
    await expect(summary).toContainText('Website development');
    await expect(summary.locator('a[href="https://www.example.com"]')).toHaveAttribute(
      'rel',
      /noopener/,
    );
    await expect(page.getByRole('list', { name: 'Demo shop screens' }).locator('img')).toHaveCount(
      2,
    );

    const sections = await page.locator('main h2').allTextContents();
    expect(sections.map((s) => s.trim())).toEqual(['Want to sell online?', 'Next project']);
    await expect(
      page.locator('main').getByRole('link', { name: 'Book a free intro call' }),
    ).toHaveAttribute('data-cal-embed', /^https:\/\/cal\.com\//);
    await expect(page.getByRole('link', { name: 'Demo Booking' })).toHaveAttribute(
      'href',
      '/work/demo-booking',
    );
  });

  test('video: the hero is the player and nothing loads from YouTube before the click', async ({
    page,
  }) => {
    const youtube: string[] = [];
    page.on('request', (request) => {
      const { hostname } = new URL(request.url());
      if (
        ['youtube.com', 'youtube-nocookie.com', 'ytimg.com', 'google.com'].some(
          (h) => hostname === h || hostname.endsWith(`.${h}`),
        )
      ) {
        youtube.push(request.url());
      }
    });
    await page.goto('/_dev/case-study-short/video');

    await expect(page.locator('main h1')).toHaveText('Demo Reel: promo video');
    await expect(page.locator('main .case-study__video')).toHaveCount(1);
    await expect(page.locator('main .case-study__cover')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Play video: Demo Reel/ })).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    );
    expect(youtube).toEqual([]);
  });

  for (const variant of ['site', 'video']) {
    for (const width of [320, 375, 1280, 1920]) {
      test(`${variant} has no horizontal overflow at ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/_dev/case-study-short/${variant}`);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  }
});

test('emits one JSON-LD graph with the project, breadcrumb and page nodes (P1.WORK.06)', async ({
  page,
}) => {
  await page.goto(PAGE);
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks).toHaveLength(1);
  const graph = JSON.parse(blocks[0] ?? '{}') as {
    '@graph': { '@type': string; '@id'?: string }[];
  };
  const types = graph['@graph'].map((n) => n['@type']);
  expect(types).toEqual(
    expect.arrayContaining([
      'WebSite',
      'Person',
      'BreadcrumbList',
      'WebPage',
      'SoftwareApplication',
    ]),
  );
  expect(types).toContain('Review');
  expect(graph['@graph'].find((n) => n['@type'] === 'SoftwareApplication')?.['@id']).toBe(
    'https://lejliczijad.com/work/demo-clinic#project',
  );
});

test.describe('case study without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('opens Architecture on click', async ({ page }) => {
    await page.goto('/work/avicena');
    const heading = page.getByRole('heading', { name: 'One codebase for the public site' });
    await expect(heading).toBeHidden();
    await page.locator('summary', { hasText: 'Architecture' }).click();
    await expect(heading).toBeVisible();
  });

  test('shows the outcome and a keyboard-accessible next project', async ({ page }) => {
    await page.goto('/work/avicena');
    await expect(page.locator('main h1')).toHaveText('Avicena: dental clinic management system');
    await expect(page.locator('.case-study__outcome')).toContainText('about 50 inquiries');
    const next = page.locator('a.case-study__next');
    await expect(next).toBeVisible();
    await expect(next.locator('img')).toHaveAttribute('alt', /.+/);
    const href = await next.getAttribute('href');
    expect(href).toMatch(/^\/work\/.+/);
    expect(href).not.toBe('/work/avicena');
    await next.focus();
    await expect(next).toBeFocused();
    await next.press('Enter');
    await expect.poll(() => new URL(page.url()).pathname).toBe(href);
  });
});

test.describe('larger screenshots', () => {
  const PROJECT = '/work/aps-aluminium';

  for (const width of [375, 1280]) {
    test(`open over the page and close with Esc at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(PROJECT);
      const link = page.getByRole('link', { name: /^View larger image:/ }).first();
      const dialog = page.getByRole('dialog', { name: 'Larger image' });
      await expect(dialog).toBeHidden();
      await expect(dialog.locator('img')).toHaveCount(0);

      await link.click();
      await expect(dialog).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(PROJECT);
      const image = dialog.getByRole('img');
      await expect(image).toHaveAttribute('alt', /.+/);
      await expect(dialog.getByRole('button', { name: 'Next image' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      await expect(image).toHaveJSProperty('complete', true);
      expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      const box = await dialog.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? width)).toBeLessThanOrEqual(width);
      expect((box?.y ?? 0) + (box?.height ?? 800)).toBeLessThanOrEqual(800);

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(dialog.locator('img')).toHaveCount(0);
      await expect(link).toBeFocused();
      await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock', /.*/);
    });
  }

  test('fits complete screenshots, navigates and zooms without moving the opener', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/work/avicena');
    const links = page.locator('a[data-lightbox-width]');
    const opener = links.first();
    // Read at the click itself: Playwright may scroll the page while it retries the click.
    const scrollAtClick = page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const options = { capture: true, once: true };
          document.addEventListener('click', () => resolve(window.scrollY), options);
        }),
    );
    await opener.click();
    const originalScroll = await scrollAtClick;
    const dialog = page.getByRole('dialog', { name: 'Larger image' });
    const view = dialog.locator('[data-lightbox-view]');
    const image = dialog.getByRole('img');
    const counter = dialog.locator('[data-lightbox-position]');
    const count = await links.count();
    expect(count).toBeGreaterThan(1);
    await expect(counter).toHaveText(`1 / ${count}`);
    const fitted = async () =>
      image.evaluate((img) => {
        const viewport = img.closest('[data-lightbox-view]');
        if (!viewport) return false;
        const bounds = img.getBoundingClientRect();
        return (
          bounds.width <= viewport.clientWidth + 1 && bounds.height <= viewport.clientHeight + 1
        );
      });
    await expect.poll(fitted).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('data-scroll-lock', /.+/);

    await dialog.getByRole('button', { name: 'Next image' }).click();
    await expect(counter).toHaveText(`2 / ${count}`);
    await expect(image).toHaveAttribute(
      'alt',
      (await links.nth(1).locator('img').getAttribute('alt')) ?? '',
    );
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveText(`1 / ${count}`);
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveText(`${count} / ${count}`);
    await expect.poll(fitted).toBe(true);

    const before = await image.evaluate((img) => img.getBoundingClientRect().width);
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    await expect(view).toHaveAttribute('data-zoomed', '');
    await expect
      .poll(() => image.evaluate((img) => img.getBoundingClientRect().width))
      .toBeGreaterThan(before);
    await dialog.getByRole('button', { name: 'Zoom out' }).click();
    await expect(view).not.toHaveAttribute('data-zoomed');
    await expect.poll(fitted).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    await expect
      .poll(() => page.evaluate((top) => Math.abs(window.scrollY - top), originalScroll))
      .toBeLessThan(3);
    await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock');
  });

  test('swipes between screenshots and pinches to zoom in the mobile viewport', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/work/avicena');
    await page
      .getByRole('link', { name: /^View larger image:/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog', { name: 'Larger image' });
    const view = dialog.locator('[data-lightbox-view]');
    const counter = dialog.locator('[data-lightbox-position]');
    const count = await page.locator('a[data-lightbox-width]').count();
    expect(count).toBeGreaterThan(1);
    const bounds = await view.boundingBox();
    if (!bounds) throw new Error('Missing gallery viewport');
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(x + 60, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y, { steps: 5 });
    await page.mouse.up();
    await expect(counter).toHaveText(`2 / ${count}`);

    // Multiple synthetic touch pointers exercise the pinch math without requiring a physical phone.
    await view.evaluate((element) => {
      // A synthetic pointer is not active in the browser's capture system.
      element.setPointerCapture = () => {};
      const rect = element.getBoundingClientRect();
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      const send = (type: string, pointerId: number, clientX: number) =>
        element.dispatchEvent(
          new PointerEvent(type, {
            pointerId,
            pointerType: 'touch',
            clientX,
            clientY: cy,
            button: 0,
            bubbles: true,
          }),
        );
      send('pointerdown', 11, cx - 30);
      send('pointerdown', 12, cx + 30);
      send('pointermove', 12, cx + 90);
      send('pointerup', 11, cx - 30);
      send('pointerup', 12, cx + 90);
    });
    await expect(view).toHaveAttribute('data-zoomed', '');
    await expect(counter).toHaveText(`2 / ${count}`);
    await dialog.getByRole('button', { name: 'Next image' }).click();
    await expect(view).not.toHaveAttribute('data-zoomed');
    await expect(counter).toHaveText(`${count > 2 ? 3 : 1} / ${count}`);
  });

  test('localizes the viewer controls in Bosnian and fits a tablet viewport', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/bs/work/aps-aluminium');
    await page
      .getByRole('link', { name: /^Povećajte sliku:/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog', { name: 'Uvećana slika' });
    await expect(dialog.getByRole('button', { name: 'Sljedeća slika' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Povećajte prikaz' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Zatvorite sliku' }).click();
    await expect(dialog).toBeHidden();
  });

  test('open from the keyboard and close with the button', async ({ page }) => {
    await page.goto(PROJECT);
    const link = page.getByRole('link', { name: /^View larger image:/ }).first();
    await link.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Larger image' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Close image' }).click();
    await expect(dialog).toBeHidden();
    await expect(link).toBeFocused();
  });

  test('stay plain links to the image file without the script', async ({ page }) => {
    await page.goto(PROJECT);
    const link = page.getByRole('link', { name: /^View larger image:/ }).first();
    await expect(link).toHaveAttribute('data-astro-prefetch', 'false');
    const response = await page.request.get((await link.getAttribute('href')) ?? '');
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/webp');
  });
});
