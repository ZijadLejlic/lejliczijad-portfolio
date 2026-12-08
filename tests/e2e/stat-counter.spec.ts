import { expect, test } from '../fixtures/stable';

// StatCounter (P1.DS.17) on the component gallery. The stable fixture runs with reduced motion,
// so the counting tests switch it to no-preference first.
const group = '[data-demo-group="stats"]';
const first = `${group} .stat-counter:nth-child(1)`;
const number = '[data-stat-number]';

test.describe('StatCounter, counting', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('waits at 0 off screen, then counts up to the exact final number', async ({ page }) => {
    await page.goto('/_dev/ui');
    const stat = page.locator(first);
    await expect(stat).toHaveAttribute('data-stat-state', 'waiting');
    await expect(stat.locator(number)).toHaveText('0');

    // Record every number the counter shows, then bring it into view.
    await stat.evaluate((root) => {
      const target = root.querySelector('[data-stat-number]');
      const seen: string[] = [target?.textContent ?? ''];
      (window as unknown as { __seen: string[] }).__seen = seen;
      new MutationObserver(() => seen.push(target?.textContent ?? '')).observe(target as Node, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
    await stat.scrollIntoViewIfNeeded();

    await expect(stat).toHaveAttribute('data-stat-state', 'done', { timeout: 5000 });
    await expect(stat.locator(number)).toHaveText('42');

    const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
    const values = seen.map(Number);
    expect(values.length).toBeGreaterThan(3);
    expect(values.at(-1)).toBe(42);
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });

  test('keeps its width while counting, so the layout never shifts', async ({ page }) => {
    await page.goto('/_dev/ui');
    const stat = page.locator(`${group} .stat-counter:nth-child(3)`);
    const figure = stat.locator('.stat-counter__figure');
    await expect(stat).toHaveAttribute('data-stat-state', 'waiting');
    const waiting = await stat.boundingBox();
    const waitingFigure = await figure.boundingBox();

    await stat.scrollIntoViewIfNeeded();
    await expect(stat).toHaveAttribute('data-stat-state', 'done', { timeout: 5000 });
    await expect(stat.locator(number)).toHaveText('1,250');
    const done = await stat.boundingBox();
    const doneFigure = await figure.boundingBox();

    expect(Math.round(waitingFigure?.width ?? 0)).toBe(Math.round(doneFigure?.width ?? -1));
    expect(Math.round(waitingFigure?.height ?? 0)).toBe(Math.round(doneFigure?.height ?? -1));
    expect(Math.round(waiting?.height ?? 0)).toBe(Math.round(done?.height ?? -1));
  });

  test('shows the real numbers at once when reduced motion is switched on while waiting', async ({
    page,
  }) => {
    await page.goto('/_dev/ui');
    const stat = page.locator(first);
    await expect(stat).toHaveAttribute('data-stat-state', 'waiting');
    // Reduced motion switched on mid-way shows the real numbers at once.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(stat).toHaveAttribute('data-stat-state', 'done');
    await expect(stat.locator(number)).toHaveText('42');
  });
});

test.describe('StatCounter, always correct', () => {
  test('shows the final numbers at once with reduced motion', async ({ page }) => {
    await page.goto('/_dev/ui');
    const stats = page.locator(`${group} .stat-counter`);
    await expect(stats.locator(number)).toHaveText(['42', '40', '1,250', '4.8']);
    await expect(stats.first()).not.toHaveAttribute('data-stat-state', 'waiting');
  });

  test('exposes the final value as text and hides the drawn figure', async ({ page }) => {
    await page.goto('/_dev/ui');
    const stats = page.locator(`${group} .stat-counter`);
    await expect(stats.nth(1).locator('.stat-counter__spoken')).toHaveText('about 40%');
    await expect(stats.nth(2).locator('.stat-counter__spoken')).toHaveText('€1,250');
    await expect(stats.first().locator('.stat-counter__figure')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    // The label stays readable next to the value.
    await expect(stats.first()).toContainText('Demo projects shipped');
  });

  test('draws "~" and the symbols around the number', async ({ page }) => {
    await page.goto('/_dev/ui');
    const figure = page.locator(`${group} .stat-counter:nth-child(2) .stat-counter__figure`);
    await expect(figure).toHaveText('~40%');
  });
});

test.describe('StatCounter, without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('ships the final numbers', async ({ page }) => {
    await page.goto('/_dev/ui');
    await expect(page.locator(`${group} ${number}`)).toHaveText(['42', '40', '1,250', '4.8']);
  });
});

test.describe('StatCounter, narrow screens', () => {
  test('does not overflow at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/_dev/ui#stat-counter');
    const overflow = await page.locator(group).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const stats = page.locator(`${group} .stat-counter`);
    const viewport = page.viewportSize()?.width ?? 320;
    for (const box of await stats.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().right),
    )) {
      expect(box).toBeLessThanOrEqual(viewport);
    }
  });
});
