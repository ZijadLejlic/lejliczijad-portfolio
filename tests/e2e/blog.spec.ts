import { expect, test } from '../fixtures/stable';

// Blog listing (P2.BLOG.01), rendered from demo fixtures at /_dev/blog/* (14 posts, 12 a page).
const PAGE = '/_dev/blog/index';

test.describe('blog listing', () => {
  test('shows twelve newest posts, the topic filter and a link to the next page', async ({
    page,
  }) => {
    await page.goto(PAGE);
    await expect(page.locator('main h1')).toHaveText('Blog');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Blog');

    const cards = page.locator('main article');
    await expect(cards).toHaveCount(12);
    await expect(cards.first().getByRole('heading', { level: 2 })).toContainText('Demo post with');
    await expect(cards.first().locator('time')).toHaveAttribute('datetime', '2026-12-14');

    const filter = page.getByRole('navigation', { name: 'Filter by topic' });
    await expect(filter.getByRole('link', { name: 'All posts' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(filter.getByRole('link', { name: /^demo/ })).toHaveAttribute(
      'href',
      '/blog/tag/demo',
    );

    const pager = page.getByRole('navigation', { name: 'Pagination' });
    await expect(pager).toContainText('Page 1 of 2');
    await expect(pager.getByRole('link', { name: 'Older posts' })).toHaveAttribute(
      'href',
      '/blog/page/2',
    );
    await expect(pager.getByRole('link', { name: 'Newer posts' })).toHaveCount(0);
  });

  test('the second page holds the last two posts and links back', async ({ page }) => {
    await page.goto('/_dev/blog/page-2');
    await expect(page.locator('main article')).toHaveCount(2);
    const pager = page.getByRole('navigation', { name: 'Pagination' });
    await expect(pager).toContainText('Page 2 of 2');
    await expect(pager.getByRole('link', { name: 'Newer posts' })).toHaveAttribute('href', '/blog');
    await expect(pager.getByRole('link', { name: 'Older posts' })).toHaveCount(0);
  });

  test('a tag page lists only its posts and marks the tag as current', async ({ page }) => {
    await page.goto('/_dev/blog/tag-booking');
    await expect(page.locator('main h1')).toHaveText('Posts tagged booking');
    const cards = page.locator('main article');
    await expect(cards).not.toHaveCount(0);
    for (const card of await cards.all()) {
      await expect(card.getByRole('list', { name: 'Topics' })).toContainText('booking');
    }
    const filter = page.getByRole('navigation', { name: 'Filter by topic' });
    await expect(filter.getByRole('link', { name: /^booking/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toHaveCount(0);
  });

  test('an empty blog shows an empty state', async ({ page }) => {
    await page.goto('/_dev/blog/empty');
    await expect(page.locator('main h1')).toHaveText('Blog');
    await expect(page.getByText('No articles have been published yet.')).toBeVisible();
    await expect(page.locator('main article')).toHaveCount(0);
  });

  test('a card is one tab stop that opens the post', async ({ page }) => {
    await page.goto(PAGE);
    const card = page.locator('main article').nth(1);
    await expect(card.getByRole('link')).toHaveCount(1);
    await expect(card.getByRole('link')).toHaveAttribute('href', '/blog/demo-post-2');
  });

  test('does not scroll sideways on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(PAGE);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('the real /blog route renders the listing', async ({ page }) => {
    await page.goto('/blog');
    await expect(page.locator('main h1')).toHaveText('Blog');
  });
});
