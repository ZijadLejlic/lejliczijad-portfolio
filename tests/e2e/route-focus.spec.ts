// Focus and announcement after client-side navigation (P1.LAY.09). Imports `test` from Playwright
// directly, like lifecycle.spec.ts: the harness at /_dev/lifecycle/* exists in dev and preview
// builds only (src/lib/dev-pages.ts) and goes through the real BaseLayout and client router.
//
// "Gotovo kad": a screen reader hears the new page. Real VoiceOver is not driven here (P1.QA.05);
// this checks what it reads: focus on the new <h1> and Astro's live region holding the new title.
import { expect, test, type Page } from '@playwright/test';

const WEBKIT_NAVIGATION_PACE_MS = 350;

async function activeElementInfo(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return { tag: el?.tagName ?? '', text: el?.textContent?.trim() ?? '' };
  });
}

async function pace(page: Page): Promise<void> {
  if (test.info().project.name.match(/webkit|iphone/))
    await page.waitForTimeout(WEBKIT_NAVIGATION_PACE_MS);
}

test('a first full load leaves focus alone', async ({ page }) => {
  await page.goto('/_dev/lifecycle/one?fx=off');
  expect((await activeElementInfo(page)).tag).toBe('BODY');
});

test('clicking a link moves focus to the new h1 and announces the new title', async ({ page }) => {
  await page.goto('/_dev/lifecycle/one?fx=off');
  await page.evaluate(() => {
    (window as unknown as { __sameDocument: boolean }).__sameDocument = true;
  });

  await page.locator('[data-lc-link]').click();
  await expect(page).toHaveURL(/\/_dev\/lifecycle\/two/);

  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  expect(await activeElementInfo(page)).toEqual({ tag: 'H1', text: 'Lifecycle: Two' });
  // Same document: this was a client-side swap, not a reload.
  expect(
    await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument),
  ).toBe(true);

  // Astro's own assertive live region carries the document title (and is filled after a short delay).
  const announcer = page.locator('.astro-route-announcer');
  await expect(announcer).toHaveAttribute('aria-live', 'assertive');
  await expect(announcer).toHaveText('Lifecycle Two — dev');
  expect(await announcer.count()).toBe(1);
});

test('the keyboard flow lands on the h1 and Tab continues from there', async ({
  page,
  browserName,
}) => {
  test.skip(
    test.info().project.name.match(/pixel|iphone/) !== null,
    'No physical keyboard on the mobile projects.',
  );
  // The link is focused by script, because Safari only tabs to links when an OS option is on.
  await page.goto('/_dev/lifecycle/one?fx=off');
  const link = page.locator('[data-lc-link]');
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/_dev\/lifecycle\/two/);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

  // Tab moves forward from the heading, into the page content: the next focusable is the link.
  // WebKit skips links on Tab unless the OS option is on (see above), so it stops at the heading.
  if (browserName === 'webkit') return;
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-lc-link]')).toBeFocused();
});

test('Back and Forward move focus to the h1 of the page they arrive on', async ({ page }) => {
  await page.goto('/_dev/lifecycle/one?fx=off');
  await page.locator('[data-lc-link]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lifecycle: Two');
  await pace(page);

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lifecycle: One');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await pace(page);

  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lifecycle: Two');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('focusing the h1 does not scroll the page', async ({ page }) => {
  await page.goto('/_dev/lifecycle/one?fx=off');
  await page.setViewportSize({ width: 1280, height: 300 });
  await page.locator('[data-lc-link]').click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  // The router lands a new page at the top; focus must not pull it elsewhere.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('a link with a hash that exists on the new page keeps the anchor, not the h1', async ({
  page,
}) => {
  await page.goto('/_dev/lifecycle/one?fx=off');
  await page.evaluate(() => {
    const a = document.createElement('a');
    a.href = '/_dev/lifecycle/two#main-content';
    a.id = 'to-anchor';
    a.textContent = 'Jump to main on page two';
    document.body.append(a);
  });
  await page.locator('#to-anchor').click();
  await expect(page).toHaveURL(/\/_dev\/lifecycle\/two#main-content/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lifecycle: Two');
  await expect(page.getByRole('heading', { level: 1 })).not.toBeFocused();
});
