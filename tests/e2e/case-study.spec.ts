import { expect, test } from '../fixtures/stable';

// Full case study template (P1.WORK.03), rendered from demo fixtures at /_dev/case-study.
const PAGE = '/_dev/case-study';

test('renders all sections of a full case study in order', async ({ page }) => {
  await page.goto(PAGE);

  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(page.locator('main h1')).toHaveText('Demo Clinic');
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
    'Next project',
  ]);

  // Body text carries the FX shield like every other text block (P1.FX.12).
  await expect(page.locator('main h2').first()).toHaveAttribute('data-fx-shield', 'large');
  await expect(page.locator('main p', { hasText: 'how the client worked before' })).toHaveAttribute(
    'data-fx-shield',
    'accent',
  );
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
    await expect(page.locator('main h1')).toHaveText('Demo Shop');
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
    expect(sections.map((s) => s.trim())).toEqual(['Next project']);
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

    await expect(page.locator('main h1')).toHaveText('Demo Reel');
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

  test('shows the outcome and a keyboard-accessible next project', async ({ page }) => {
    await page.goto('/work/avicena');
    await expect(page.locator('main h1')).toHaveText('PZU Avicena');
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

test('mobile screenshots remain readable through a larger native image link', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto('/work/aps-aluminium');
  const link = page.getByRole('link', { name: /^View larger image:/ }).first();
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('data-astro-prefetch', 'false');
  const href = await link.getAttribute('href');
  expect(href).toBeTruthy();
  const response = await page.request.get(href ?? '');
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/webp');
});
