import { expect, test } from '../fixtures/stable';

// Article template (P2.BLOG.02), rendered from demo fixtures at /_dev/post.
const PAGE = '/_dev/post';

test('shows the article parts: meta line, contents, body, blocks and related posts', async ({
  page,
}) => {
  await page.goto(PAGE);

  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Blog');

  const meta = page.locator('.post__meta');
  await expect(meta).toContainText('By Zijad Lejlić');
  await expect(meta.locator('time').first()).toHaveAttribute('datetime', '2026-12-01');
  await expect(meta).toContainText('Updated Dec 10, 2026');
  await expect(meta).toContainText('4 min read');

  await expect(page.getByRole('navigation', { name: 'On this page' }).getByRole('link')).toHaveText(
    ['Demo first section', 'Demo subsection', 'Demo code section', 'Demo closing section'],
  );
  await expect(page.getByRole('link', { name: 'Demo subsection' })).toHaveAttribute(
    'href',
    '#demo-subsection',
  );

  // Shiki ran at build time: tokens are colored by classes, with no style attributes.
  const code = page.locator('pre.astro-code');
  await expect(code).toBeVisible();
  await expect(page.locator('pre.astro-code[style], pre.astro-code [style]')).toHaveCount(0);
  const keyword = code.locator('.astro-code-token-keyword').first();
  await expect(keyword).toBeVisible();
  const color = (element: Element) => getComputedStyle(element).color;
  expect(await keyword.evaluate(color)).not.toBe(await code.evaluate(color));

  await expect(page.getByRole('link', { name: 'Get the guide' })).toHaveAttribute(
    'href',
    '/guide/web-app-cost',
  );
  await expect(page.getByRole('link', { name: 'Book a call' }).last()).toHaveAttribute(
    'href',
    '/contact',
  );
  await expect(page.getByRole('region', { name: 'Keep reading' }).getByRole('link')).toHaveText([
    'Demo related article one',
    'Demo related article two',
  ]);
});

test('emits one JSON-LD graph whose BlogPosting is complete and cross-linked (P2.BLOG.04)', async ({
  page,
}) => {
  await page.goto(PAGE);
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks).toHaveLength(1);
  const graph = JSON.parse(blocks[0] ?? '{}') as { '@graph': Record<string, unknown>[] };
  const nodes = graph['@graph'];
  const posting = nodes.find((n) => n['@type'] === 'BlogPosting');
  const webPage = nodes.find((n) => n['@type'] === 'WebPage');

  expect(posting).toMatchObject({
    '@id': 'https://lejliczijad.com/blog/demo-article#post',
    headline: expect.any(String),
    description: expect.any(String),
    datePublished: expect.stringMatching(/^2026-12-01/),
    dateModified: expect.stringMatching(/^2026-12-10/),
    author: { '@id': 'https://lejliczijad.com/#person' },
    publisher: { '@id': 'https://lejliczijad.com/#person' },
    mainEntityOfPage: { '@id': webPage?.['@id'] },
  });
  expect(posting?.['image']).toEqual([expect.stringMatching(/^https:\/\//)]);
  expect(webPage?.['mainEntity']).toEqual({ '@id': posting?.['@id'] });
});

for (const width of [320, 375, 768, 1280, 1920]) {
  test(`has no horizontal overflow at ${width} px and the code block scrolls inside`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await page.locator('pre.astro-code').boundingBox();
    expect(box && box.x + box.width).toBeLessThanOrEqual(width);
  });
}
