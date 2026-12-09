// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

// P1.FACE.07: the hero head turns towards the mouse within ±25° yaw and ±12° pitch, without a jump
// when the mouse enters, and sways on its own without a mouse. Read from the debug panel
// (`?fx=debug`, P1.FX.19). Needs hardware WebGL, so it is skipped in CI; smoothness is judged by
// eye in a headed browser (PR).

// The config emulates reduced motion, which keeps FX static; the turn needs the live vortex.
test.use({ reducedMotion: 'no-preference' });

const row = (id: string): string => `[data-fx-debug] [data-fx-debug-row="${id}"]`;

async function read(page: Page, id: string): Promise<string> {
  return (await page.locator(row(id)).first().textContent()) ?? '';
}

async function angles(page: Page): Promise<{ yaw: number; pitch: number }> {
  return {
    yaw: Number(await read(page, 'face-yaw')),
    pitch: Number(await read(page, 'face-pitch')),
  };
}

async function open(page: Page): Promise<void> {
  test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?fx=debug');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 15_000,
  });
  test.skip(
    (await canvas.getAttribute('data-fx-status')) !== 'running',
    'No hardware WebGL2 in this browser',
  );
  await expect(page.locator('[data-fx-face]')).toHaveAttribute('data-fx-face', 'drawn', {
    timeout: 15_000,
  });
}

/** Synthetic pointer events, so the type can be mouse or touch on any project. */
async function point(page: Page, pointerType: string, x: number, y: number): Promise<void> {
  await page.evaluate(
    ([type, clientX, clientY]) => {
      document.body.dispatchEvent(
        new PointerEvent('pointermove', {
          pointerType: String(type),
          clientX: Number(clientX),
          clientY: Number(clientY),
          bubbles: true,
        }),
      );
    },
    [pointerType, x, y],
  );
}

test('without a mouse the head sways on its own', async ({ page }) => {
  await open(page);
  await expect.poll(() => read(page, 'face-turn')).toBe('auto');
  const first = await angles(page);
  await page.waitForTimeout(1500);
  const later = await angles(page);
  expect(Math.abs(later.yaw - first.yaw) + Math.abs(later.pitch - first.pitch)).toBeGreaterThan(
    0.1,
  );
  expect(Math.abs(later.yaw)).toBeLessThanOrEqual(9);
});

test('the head turns towards the mouse, eases in and stays within its limits', async ({ page }) => {
  await open(page);
  const head = await page.locator('[data-fx-face]').boundingBox();
  if (!head) throw new Error('No face anchor box');
  const before = await angles(page);

  // Far up and to the right of the head: the target is near the limits.
  await point(page, 'mouse', 1279, 0);
  await expect.poll(() => read(page, 'face-turn')).toBe('pointer');
  // A few frames later the head has started to move but not jumped to the target.
  const early = await angles(page);
  expect(Math.abs(early.yaw - before.yaw)).toBeLessThan(15);

  await expect.poll(async () => (await angles(page)).yaw, { timeout: 3000 }).toBeGreaterThan(0);
  // Headed windows running in parallel steal focus from each other, and a window `blur` resets the
  // pointer (it is no longer where the user looks); move it again before reading the settled turn.
  for (let i = 0; i < 5; i += 1) {
    await point(page, 'mouse', 1279, 0);
    await page.waitForTimeout(300);
  }
  const settled = await angles(page);
  expect(settled.yaw).toBeGreaterThan(3);
  expect(settled.yaw).toBeLessThanOrEqual(25.5);
  expect(Math.abs(settled.pitch)).toBeLessThanOrEqual(12.5);

  // Far to the left: the head turns the other way.
  await point(page, 'mouse', 0, head.y + head.height / 2);
  await expect.poll(async () => (await angles(page)).yaw, { timeout: 3000 }).toBeLessThan(0);
});

test('a touch never turns the head', async ({ page }) => {
  await open(page);
  await point(page, 'touch', 1279, 0);
  await page.waitForTimeout(300);
  expect(await read(page, 'face-turn')).toBe('auto');
});
