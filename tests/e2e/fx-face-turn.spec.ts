// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

// P1.FACE.07: the hero head turns towards the mouse within ±25° yaw and ±12° pitch, without a jump
// when the mouse enters, and sways on its own without a mouse. Read from the debug panel
// (`?fx=debug`, P1.FX.19). Needs hardware WebGL, so it is skipped in CI; smoothness is judged by
// eye in a headed browser (PR).

// The config emulates reduced motion, which keeps FX static; the turn needs the live vortex.
test.use({ reducedMotion: 'no-preference' });
// Headed windows running side by side steal focus (a window blur resets the pointer) and catch the
// real cursor, so this file runs its tests one after another.
test.describe.configure({ mode: 'serial' });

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
  // The sway's own range (±4° around −15°) is checked in face-turn.test.ts: in a headed run the real cursor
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
// panel here refreshes only every 250 ms. Angles are relative to looking at the viewer.
test('the head looks towards the pointer, the headline included', async ({ page }) => {
  await open(page);
  const head = await page.locator('[data-fx-face]').boundingBox();
  const title = await page.locator('#hero-title').boundingBox();
  if (!head || !title) throw new Error('No hero boxes');

  // On the headline (left of the head): the head turns left, towards it.
  await point(page, 'mouse', title.x + title.width / 2, title.y + title.height / 2);
  await expect.poll(() => read(page, 'face-turn')).toBe('pointer');
  const atTitle = await settleAt(page, title.x + title.width / 2, title.y + title.height / 2);
  expect(atTitle.yaw).toBeLessThan(-15);
  expect(atTitle.yaw).toBeGreaterThanOrEqual(-25.5);

  // Right edge, high up: the head turns back to the right (the face sits near this edge on a
  // desktop, so the turn is small) and looks up.
  const corner = await settleAt(page, 1279, 0);
  expect(corner.yaw).toBeGreaterThan(atTitle.yaw + 15);
  expect(corner.pitch).toBeGreaterThan(5);
  expect(corner.pitch).toBeLessThanOrEqual(12.5);

  // Low on the left: down and left.
  const low = await settleAt(page, 0, 799);
  expect(low.yaw).toBeLessThan(-15);
  expect(low.pitch).toBeLessThan(0);
});

test('a touch never turns the head, and hands a mouse turn back to the sway', async ({ page }) => {
  await open(page);
  await point(page, 'mouse', 1279, 0);
  await expect.poll(() => read(page, 'face-turn')).toBe('pointer');
  await point(page, 'touch', 1279, 0);
  await expect.poll(() => read(page, 'face-turn')).toBe('auto');
});
