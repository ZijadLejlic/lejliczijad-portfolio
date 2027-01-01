// Use real WebGL uniforms so a broken connection between the orbit and the draw pass fails here.
import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    readOrbitOpacity?: () => number;
  }
}

test.use({ reducedMotion: 'no-preference' });
// CI draws WebGL in software at 2–3 FPS and the loop clamps each frame's delta, so the easing needs
// more wall time there than on a real device. The target value itself is not loosened.
const SETTLE = { timeout: 15_000 };
// PARTICLE_LOOK.OPACITY × INTENSITY (hero, trail). Fixed values, not one measured at the start: the
// first frames still ease while the layout of the page changes for the running FX. Phones draw
// dimmer: orbit.ts goes from MOBILE_GAIN at 375px to full brightness at 768px.
const HERO_OPACITY = 0.6 * 0.75;
const READING_OPACITY = 0.6 * 0.3;

for (const tier of ['high', 'medium', 'low']) {
  test(`Home dims the orbit through the reading sections on ${tier}`, async ({ page }, info) => {
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype;
      const lookup = proto.getUniformLocation;
      proto.getUniformLocation = function (program, name) {
        const location = lookup.call(this, program, name);
        if (name === 'uOrbitGain' && location) {
          const opacity = lookup.call(this, program, 'uOpacity');
          if (opacity) window.readOrbitOpacity = () => Number(this.getUniform(program, opacity));
        }
        return location;
      };
    });
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/?fx=' + tier);
    const canvas = page.locator('#fx');
    await expect(canvas).toHaveAttribute('data-fx-status', /^(running|failed|static)$/);
    test.skip(
      (await canvas.getAttribute('data-fx-status')) === 'static',
      'Hardware WebGL required',
    );
    await expect(canvas).toHaveAttribute('data-fx-status', 'running');
    const opacity = () => page.evaluate(() => window.readOrbitOpacity?.() ?? 0);
    const width = await page.evaluate(() => innerWidth);
    const scale = 0.8 + 0.2 * Math.min(1, Math.max(0, (width - 375) / (768 - 375)));
    await expect.poll(opacity, SETTLE).toBeCloseTo(HERO_OPACITY * scale, 2);
    await page.evaluate(() => {
      const start = document.querySelector('[data-orbit="services"]')?.closest('section');
      const end = document.querySelector('[data-orbit="process"]')?.closest('section');
      if (!start || !end) throw new Error('Missing reading section boundaries');
      const middle = (start.getBoundingClientRect().bottom + end.getBoundingClientRect().top) / 2;
      window.scrollBy({ top: middle - innerHeight / 2, behavior: 'instant' });
    });
    await expect.poll(opacity, SETTLE).toBeCloseTo(READING_OPACITY * scale, 2);
    const fps = await page.evaluate(async () => {
      const start = performance.now();
      let frames = 0;
      let now = start;
      while (now - start < 2000) {
        now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
        frames++;
      }
      return (1000 * frames) / (now - start);
    });
    await info.attach('reading-fps', { body: String(fps), contentType: 'text/plain' });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(opacity, SETTLE).toBeCloseTo(HERO_OPACITY * scale, 2);
    expect(errors).toEqual([]);
  });
}
