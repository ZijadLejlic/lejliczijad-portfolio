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
  // The sway's own range (±8°) is checked in face-turn.test.ts: in a headed run the real cursor
  // may cross this window and briefly take over, so only the hard limits are checked here.
  expect(Math.abs(later.yaw)).toBeLessThanOrEqual(25.5);
  expect(Math.abs(later.pitch)).toBeLessThanOrEqual(12.5);
});

/**
 * Moves the pointer to (x, y) a few times and returns the settled turn. Headed windows running in
 * parallel steal focus from each other, and a window `blur` resets the pointer (it is no longer
 * where the user looks), so the move is repeated while the spring settles.
 */
async function settleAt(page: Page, x: number, y: number): Promise<{ yaw: number; pitch: number }> {
  for (let i = 0; i < 6; i += 1) {
    await point(page, 'mouse', x, y);
    await page.waitForTimeout(250);
  }
  return angles(page);
}

// That a new target never makes the head jump is checked frame by frame in face-turn.test.ts; the
// panel here refreshes only every 250 ms.
test('the head looks where the pointer is on the screen', async ({ page }) => {
  await open(page);

  // Top right corner: the mouse takes over, and the head turns fully right and up.
  await point(page, 'mouse', 1279, 0);
  await expect.poll(() => read(page, 'face-turn')).toBe('pointer');
  const corner = await settleAt(page, 1279, 0);
  expect(corner.yaw).toBeGreaterThan(20);
  expect(corner.yaw).toBeLessThanOrEqual(25.5);
  expect(corner.pitch).toBeGreaterThan(9);
  expect(corner.pitch).toBeLessThanOrEqual(12.5);

  // Centre of the screen: straight ahead, wherever the head itself is placed.
  const centre = await settleAt(page, 640, 400);
  expect(Math.abs(centre.yaw)).toBeLessThan(1.5);
  expect(Math.abs(centre.pitch)).toBeLessThan(1.5);

  // Left edge, halfway down: turned left, level.
  const left = await settleAt(page, 0, 400);
  expect(left.yaw).toBeLessThan(-20);
  expect(Math.abs(left.pitch)).toBeLessThan(1.5);
});

test('a touch never turns the head', async ({ page }) => {
  await open(page);
  await point(page, 'touch', 1279, 0);
  await page.waitForTimeout(300);
  expect(await read(page, 'face-turn')).toBe('auto');
});
