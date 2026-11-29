// Page lifecycle (P1.LAY.08). Imports `test` from Playwright directly, like view-transitions.spec.ts:
// the harness at /_dev/lifecycle/* keeps its own URLs (no `?fx=off`) and exists in dev and
// preview builds only (src/lib/dev-pages.ts).
//
// "Gotovo kad": 50 navigations do not increase the number of listeners or the memory.
import { expect, test, type Page } from '@playwright/test';

const NAVIGATIONS = 50;
const WARM_UP = 5;
// A heap that really leaks per page grows by far more than this over 45 navigations; the margin
// only covers GC timing and the router's own caches.
// WebKit throws a SecurityError after 100 history.replaceState() calls in 10 s and the client
// router uses a few per navigation, so a test that clicks faster than any visitor would trips it.
const WEBKIT_NAVIGATION_PACE_MS = 350;
const HEAP_GROWTH_LIMIT_BYTES = 3 * 1024 * 1024;

async function field(page: Page, name: string): Promise<number> {
  return Number(await page.locator(`[data-lc="${name}"]`).textContent());
}

async function navigate(
  page: Page,
  times: number,
  startsOn: 'one' | 'two',
): Promise<'one' | 'two'> {
  let current = startsOn;
  for (let i = 0; i < times; i += 1) {
    const next = current === 'one' ? 'two' : 'one';
    const startsBefore = await field(page, 'starts');
    await page.locator('[data-lc-link]').click();
    await expect(page).toHaveURL(new RegExp(`/_dev/lifecycle/${next}(\\?.*)?$`));
    // The next click waits for the new page's work to have started, so it never lands on a page
    // that is still being swapped in (WebKit keeps the old document interactive for a moment).
    await expect(page.locator('[data-lc="starts"]')).toHaveText(String(startsBefore + 1));
    current = next;
    if (test.info().project.name.match(/webkit|iphone/)) {
      await page.waitForTimeout(WEBKIT_NAVIGATION_PACE_MS);
    }
  }
  return current;
}

async function heapBytes(page: Page): Promise<number | null> {
  // Heap numbers exist only in Chromium; the other engines still run the listener assertions.
  if (test.info().project.name !== 'chromium') return null;
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('HeapProfiler.collectGarbage');
    const usage = await session.send('Runtime.getHeapUsage');
    return usage.usedSize;
  } finally {
    await session.detach();
  }
}

test('50 navigations keep listeners, timers, observers and memory flat', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/_dev/lifecycle/one');
  await expect(page.locator('[data-lc="starts"]')).toHaveText('1');
  const baseline = {
    listeners: await field(page, 'listeners'),
    own: await field(page, 'own'),
  };
  // The page's own three listeners are in the count; the rest is the layout's.
  expect(baseline.own).toBe(3);
  expect(baseline.listeners).toBeGreaterThanOrEqual(3);

  // A full reload would wipe this marker; the client router keeps the same document.
  await page.evaluate(() => {
    (window as unknown as { __sameDocument: boolean }).__sameDocument = true;
  });

  let current = await navigate(page, WARM_UP, 'one');
  const warmHeap = await heapBytes(page);

  current = await navigate(page, NAVIGATIONS - WARM_UP, current);
  const finalHeap = await heapBytes(page);

  expect(await page.evaluate(() => '__sameDocument' in window)).toBe(true);
  // Every page started its work once and stopped the previous page's before the swap.
  expect(await field(page, 'starts')).toBe(NAVIGATIONS + 1);
  expect(await field(page, 'stops')).toBe(NAVIGATIONS);
  expect(await field(page, 'own')).toBe(3);
  expect(await field(page, 'intervals')).toBe(1);
  expect(await field(page, 'observers')).toBe(1);
  expect(await field(page, 'listeners')).toBe(baseline.listeners);

  if (warmHeap !== null && finalHeap !== null) {
    expect(finalHeap - warmHeap).toBeLessThan(HEAP_GROWTH_LIMIT_BYTES);
  }
  expect(current).toBe(NAVIGATIONS % 2 === 0 ? 'one' : 'two');
});

test('the counter notices a page that forgets its cleanup', async ({ page }) => {
  // Proves the test above can fail: with `?leak=1` the harness skips its cleanup.
  await page.goto('/_dev/lifecycle/one?leak=1');
  await expect(page.locator('[data-lc="starts"]')).toHaveText('1');
  const before = await field(page, 'listeners');

  // The link target has no `?leak=1`, but the flag was read once when the script first ran.
  await navigate(page, 4, 'one');

  expect(await field(page, 'own')).toBe(3 * 5);
  expect(await field(page, 'intervals')).toBe(5);
  expect(await field(page, 'listeners')).toBe(before + 3 * 4);
});
