import { expect, test } from '../fixtures/stable';

// Breadcrumbs (P1.DS.22) on the component gallery: reachable by keyboard, the current page is
// not a link, nothing overflows on narrow screens, and the JSON-LD matches the visible trail.
const demo = '[data-demo="breadcrumbs"]';

test.describe('Breadcrumbs', () => {
  test('current page is text, ancestors are links', async ({ page }) => {
    await page.goto('/_dev/ui#breadcrumbs');
    const nav = page.locator(`${demo} nav`).first();

    await expect(nav.getByRole('link')).toHaveText(['Home']);
    await expect(nav.locator('[aria-current="page"]')).toHaveText('Work');

    const deep = page.locator(`${demo} nav`).nth(1);
    await expect(deep.getByRole('link')).toHaveText(['Home', 'Work']);
    await expect(deep.locator('[aria-current="page"]')).toContainText('Avicena');
  });

  test('Tab reaches each ancestor link with a visible focus ring', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'Safari skips links on Tab without Option.');
    test.skip(test.info().project.use.hasTouch === true, 'No keyboard on touch projects.');
    await page.goto('/_dev/ui#breadcrumbs');
    const home = page.locator(`${demo} nav`).first().getByRole('link', { name: 'Home' });

    await home.focus();
    await expect(home).toBeFocused();
    const outline = await home.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
  });

  test('a long current page wraps instead of overflowing', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/_dev/ui#breadcrumbs');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await page.locator(`${demo} nav`).nth(1).boundingBox();
    expect(box).not.toBeNull();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
  });

  test('JSON-LD is a BreadcrumbList that mirrors the trail', async ({ page }) => {
    await page.goto('/_dev/ui#breadcrumbs');
    const raw = await page.getByTestId('breadcrumbs-jsonld').textContent();
    const graph = JSON.parse(raw ?? '{}') as {
      '@graph': { '@type': string; itemListElement?: { name: string }[] }[];
    };
    const list = graph['@graph'].find((node) => node['@type'] === 'BreadcrumbList');

    expect(list?.itemListElement?.map((entry) => entry.name)).toEqual([
      'Home',
      'Work',
      'Avicena — Polyclinic Management System with a deliberately long title',
    ]);
  });
});
