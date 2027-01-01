// FX spec: imports `test` from Playwright directly, because the stable fixture forces `?fx=off`
// (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

import { TRANSITION_ATTRIBUTE } from '@/fx/transitions/controller';

// P1.FX.21: memory test. With the live vortex on the high tier, 50 client-side navigations
// (Home ↔ Contact, so the hero head and the particle page transition run every other page) and
// then 10 minutes of idle on Home must not grow the JS heap or the GPU memory by more than 10 %.
//
// GPU memory: an init script wraps the WebGL2 calls that create, size and delete GPU objects and
// keeps a live count and byte estimate per object (buffers from bufferData, textures from
// texImage2D/texStorage2D level 0, renderbuffers from renderbufferStorage; programs, shaders,
// framebuffers and vertex arrays are counted). The canvas' own drawing buffer is not in it (its
// size only follows the viewport, which stays fixed here). The JS heap is Chromium's used heap after
// a forced GC (CDP), the same probe as lifecycle.spec.ts. Playwright keeps the DevTools network
// agent on in Chromium, and it holds every fetched resource (a parsed stylesheet per Contact visit),
// so the heap here is an upper bound: the same run over raw CDP without that agent sits ~1.8 MB lower
// and grows less (PR for P1.FX.21).
//
// Needs hardware WebGL (headless Chromium falls back to SwiftShader, which is the `static` tier),
// so it is skipped in CI and runs locally with `--headed`. The idle phase lasts FX_MEMORY_IDLE_MS
// (default 10 min); the report goes to the console and is attached to the test as JSON.

declare const process: { env: Record<string, string | undefined> };

const NAVIGATIONS = 50;
// The first ~10 navigations fill one-time state on both pages (lazy chunks, GSAP, face.bin, the
// router, JIT code): the heap grows by ~2.5 MB with FX on and by ~1.9 MB with `?fx=off`, then the
// growth flattens (PR for P1.FX.21). The 50 counted navigations start after that.
const WARM_UP = 10;
/** A sample every this many counted navigations, so the report shows the trend, not two points. */
const SAMPLE_EVERY_NAVIGATIONS = 10;
const IDLE_MS = Number(process.env.FX_MEMORY_IDLE_MS ?? 10 * 60_000);
const SAMPLE_EVERY_MS = 60_000;
/** "Gotovo kad" in prd.md P1.FX.21: no growth over 10 %. */
const MAX_GROWTH = 0.1;
/** Visits to the project pictures (P1.FX.25), and those before the first sample. */
const PICTURE_VISITS = 15;
const PICTURE_WARM_UP = 5;
/** Time for a page to settle after a navigation: transition `in` (350 ms), idle callbacks, GC. */
const SETTLE_MS = 1500;

interface GlMemory {
  bytes: number;
  counts: Record<string, number>;
  draws: number;
}

interface Sample {
  label: string;
  heapBytes: number;
  gpu: GlMemory;
}

declare global {
  interface Window {
    __glMemory?: () => GlMemory;
  }
}

/** Runs in the page before any script: tracks live WebGL2 objects and their sizes. */
function instrumentWebGl(): void {
  const proto = WebGL2RenderingContext.prototype;
  const live: Record<string, Map<object, number>> = {
    buffer: new Map(),
    texture: new Map(),
    renderbuffer: new Map(),
    framebuffer: new Map(),
    program: new Map(),
    shader: new Map(),
    vertexArray: new Map(),
  };
  const bound = new WeakMap<WebGL2RenderingContext, Map<number, object | null>>();
  const activeUnit = new WeakMap<WebGL2RenderingContext, number>();
  let draws = 0;

  // Bytes per texel of the internal formats three.js and the simulation use; 4 for the rest.
  const BYTES: Record<number, number> = {
    0x8814: 16, // RGBA32F
    0x881a: 8, // RGBA16F
    0x8815: 12, // RGB32F
    0x881b: 6, // RGB16F
    0x822e: 4, // R32F
    0x822d: 2, // R16F
    0x8229: 1, // R8
    0x1909: 1, // LUMINANCE
    0x1906: 1, // ALPHA
    0x81a6: 3, // DEPTH_COMPONENT24
    0x81a5: 2, // DEPTH_COMPONENT16
    0x88f0: 4, // DEPTH24_STENCIL8
    0x8cac: 4, // DEPTH_COMPONENT32F
  };
  const texelBytes = (format: number): number => BYTES[format] ?? 4;

  const bindings = (gl: WebGL2RenderingContext): Map<number, object | null> => {
    let map = bound.get(gl);
    if (!map) {
      map = new Map();
      bound.set(gl, map);
    }
    return map;
  };
  // Textures are bound per unit, so the key carries the active unit.
  const textureKey = (gl: WebGL2RenderingContext, target: number): number =>
    target * 64 + (activeUnit.get(gl) ?? 0);

  type Method = (this: WebGL2RenderingContext, ...args: never[]) => unknown;
  const wrap = (
    name: string,
    after: (gl: WebGL2RenderingContext, result: unknown, args: unknown[]) => void,
  ): void => {
    const original = (proto as unknown as Record<string, Method>)[name];
    if (!original) return;
    (proto as unknown as Record<string, Method>)[name] = function (
      this: WebGL2RenderingContext,
      ...args: never[]
    ) {
      const result = original.apply(this, args);
      after(this, result, args);
      return result;
    };
  };
  const creates = (name: string, kind: string): void =>
    wrap(name, (_gl, result) => {
      if (result) live[kind]?.set(result as object, 0);
    });
  const deletes = (name: string, kind: string): void =>
    wrap(name, (_gl, _result, [object]) => {
      if (object) live[kind]?.delete(object as object);
    });

  creates('createBuffer', 'buffer');
  creates('createTexture', 'texture');
  creates('createRenderbuffer', 'renderbuffer');
  creates('createFramebuffer', 'framebuffer');
  creates('createProgram', 'program');
  creates('createShader', 'shader');
  creates('createVertexArray', 'vertexArray');
  deletes('deleteBuffer', 'buffer');
  deletes('deleteTexture', 'texture');
  deletes('deleteRenderbuffer', 'renderbuffer');
  deletes('deleteFramebuffer', 'framebuffer');
  deletes('deleteProgram', 'program');
  deletes('deleteShader', 'shader');
  deletes('deleteVertexArray', 'vertexArray');

  wrap('activeTexture', (gl, _r, [unit]) => activeUnit.set(gl, Number(unit) - 0x84c0));
  wrap('bindBuffer', (gl, _r, [target, buffer]) =>
    bindings(gl).set(Number(target), (buffer as object | null) ?? null),
  );
  wrap('bindTexture', (gl, _r, [target, texture]) =>
    bindings(gl).set(textureKey(gl, Number(target)), (texture as object | null) ?? null),
  );
  wrap('bindRenderbuffer', (gl, _r, [target, renderbuffer]) =>
    bindings(gl).set(Number(target), (renderbuffer as object | null) ?? null),
  );

  wrap('bufferData', (gl, _r, [target, data]) => {
    const buffer = bindings(gl).get(Number(target));
    if (!buffer || !live.buffer?.has(buffer)) return;
    const bytes =
      typeof data === 'number' ? data : ((data as ArrayBufferView | null)?.byteLength ?? 0);
    live.buffer.set(buffer, bytes);
  });
  wrap('texStorage2D', (gl, _r, [target, , format, width, height]) => {
    const texture = bindings(gl).get(textureKey(gl, Number(target)));
    if (!texture || !live.texture?.has(texture)) return;
    live.texture.set(texture, Number(width) * Number(height) * texelBytes(Number(format)));
  });
  wrap('texImage2D', (gl, _r, args) => {
    const [target, level, format] = args;
    if (Number(level) !== 0) return;
    const texture = bindings(gl).get(textureKey(gl, Number(target)));
    if (!texture || !live.texture?.has(texture)) return;
    // The 6-argument form takes its size from an image, canvas or bitmap source.
    const source = args.length === 6 ? (args[5] as { width?: number; height?: number }) : null;
    const width = source ? (source.width ?? 0) : Number(args[3]);
    const height = source ? (source.height ?? 0) : Number(args[4]);
    live.texture.set(texture, width * height * texelBytes(Number(format)));
  });
  wrap('renderbufferStorage', (gl, _r, [target, format, width, height]) => {
    const renderbuffer = bindings(gl).get(Number(target));
    if (!renderbuffer || !live.renderbuffer?.has(renderbuffer)) return;
    live.renderbuffer.set(
      renderbuffer,
      Number(width) * Number(height) * texelBytes(Number(format)),
    );
  });
  for (const name of [
    'drawArrays',
    'drawElements',
    'drawArraysInstanced',
    'drawElementsInstanced',
  ]) {
    wrap(name, () => {
      draws += 1;
    });
  }

  window.__glMemory = () => {
    const counts: Record<string, number> = {};
    let bytes = 0;
    for (const [kind, map] of Object.entries(live)) {
      counts[kind] = map.size;
      for (const size of map.values()) bytes += size;
    }
    return { bytes, counts, draws };
  };
}

async function heapBytes(page: Page): Promise<number> {
  const session = await page.context().newCDPSession(page);
  try {
    // Two passes: the first frees objects whose finalizers release more.
    await session.send('HeapProfiler.collectGarbage');
    await session.send('HeapProfiler.collectGarbage');
    const usage = await session.send('Runtime.getHeapUsage');
    return usage.usedSize;
  } finally {
    await session.detach();
  }
}

async function gpuMemory(page: Page): Promise<GlMemory> {
  const memory = await page.evaluate(() => window.__glMemory?.());
  if (!memory) throw new Error('WebGL instrumentation is missing');
  return memory;
}

async function sample(page: Page, label: string): Promise<Sample> {
  await page.waitForTimeout(SETTLE_MS);
  return { label, heapBytes: await heapBytes(page), gpu: await gpuMemory(page) };
}

async function waitForHead(page: Page): Promise<void> {
  await expect(page.locator('[data-fx-face="drawn"]')).toHaveCount(1, { timeout: 20_000 });
}

/** Home → Contact and back (wordmark), waiting until each transition has ended. */
async function navigate(page: Page, times: number): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    const onHome = new URL(page.url()).pathname === '/';
    const href = onHome ? '/contact' : '/';
    // Visible links only: on Home the header CTA hides next to the hero's own (P1.LAY.12).
    // Not a "Book a call" button either: it opens the calendar on the same page (P5.UP.03).
    await page.locator(`a[href="${href}"]:not([data-cal-embed]):visible`).first().click();
    await page.waitForURL((url) => url.pathname === href);
    await expect(page.locator('html')).not.toHaveAttribute(TRANSITION_ATTRIBUTE, /.+/);
    if (href === '/') await waitForHead(page);
  }
}

const growth = (from: number, to: number): number => (to - from) / from;
const mb = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
const pct = (value: number): string => `${(value * 100).toFixed(1)} %`;

test.describe.configure({ mode: 'serial' });

// File-level skips run before a browser is launched: the Chromium flags below make WebKit's launch
// fail, so a skip inside the test would come too late.
test.skip(Boolean(process.env.CI), 'Needs a hardware GPU; checked locally');
test.skip(({ browserName }) => browserName !== 'chromium', 'Heap numbers come from Chromium (CDP)');

test.use({
  reducedMotion: 'no-preference',
  viewport: { width: 1280, height: 800 },
  // A headed window behind other windows must keep drawing, or the idle phase would measure a
  // paused loop.
  launchOptions: {
    args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
  },
});

test('50 navigations and idle keep JS and GPU memory flat', async ({ page }, info) => {
  test.setTimeout(IDLE_MS + 5 * 60_000);

  await page.addInitScript(instrumentWebGl);
  // A forced tier measures FPS but never changes the tier, so GPU memory cannot move with it.
  await page.goto('/?fx=high&intro=off');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 20_000,
  });
  test.skip((await canvas.getAttribute('data-fx-status')) !== 'running', 'No hardware WebGL2');
  await waitForHead(page);

  // Warm-up: shaders compiled, face.bin loaded and kept (tech.md §7.4), router caches filled.
  await navigate(page, WARM_UP);
  const samples: Sample[] = [await sample(page, 'baseline (after warm-up)')];

  for (let done = 0; done < NAVIGATIONS; done += SAMPLE_EVERY_NAVIGATIONS) {
    await navigate(page, SAMPLE_EVERY_NAVIGATIONS);
    // An even step ends every sample on Home, the page with the head.
    expect(new URL(page.url()).pathname).toBe('/');
    samples.push(await sample(page, `after ${done + SAMPLE_EVERY_NAVIGATIONS} navigations`));
  }
  const afterNav = samples.at(-1);

  const idleStart = Date.now();
  while (Date.now() - idleStart < IDLE_MS) {
    await page.waitForTimeout(Math.min(SAMPLE_EVERY_MS, IDLE_MS - (Date.now() - idleStart)));
    const minutes = ((Date.now() - idleStart) / 60_000).toFixed(1);
    samples.push(await sample(page, `idle ${minutes} min`));
  }

  // The same element and the same document all along, still drawing.
  await expect(canvas).toHaveAttribute('data-fx-status', 'running');

  const [baseline] = samples;
  if (!baseline) throw new Error('No baseline sample');
  const lines = samples.map(
    (s) =>
      `${s.label.padEnd(28)} heap ${mb(s.heapBytes).padStart(10)} (${pct(growth(baseline.heapBytes, s.heapBytes)).padStart(7)})` +
      `  gpu ${mb(s.gpu.bytes).padStart(10)} (${pct(growth(baseline.gpu.bytes, s.gpu.bytes)).padStart(7)})` +
      `  ${JSON.stringify(s.gpu.counts)}  draws ${s.gpu.draws}`,
  );
  console.log(`\nP1.FX.21 memory report\n${lines.join('\n')}\n`);
  await info.attach('fx-memory.json', {
    body: JSON.stringify(samples, null, 2),
    contentType: 'application/json',
  });

  const last = samples.at(-1);
  if (!afterNav || !last) throw new Error('Missing samples');
  // The loop kept drawing through the idle phase (a paused loop would trivially pass).
  expect(last.gpu.draws).toBeGreaterThan(afterNav.gpu.draws + IDLE_MS / 1000);

  for (const s of samples.slice(1)) {
    expect(growth(baseline.heapBytes, s.heapBytes), `JS heap, ${s.label}`).toBeLessThanOrEqual(
      MAX_GROWTH,
    );
    expect(growth(baseline.gpu.bytes, s.gpu.bytes), `GPU bytes, ${s.label}`).toBeLessThanOrEqual(
      MAX_GROWTH,
    );
    for (const [kind, count] of Object.entries(s.gpu.counts)) {
      const start = baseline.gpu.counts[kind] ?? 0;
      expect(count, `live ${kind} objects, ${s.label}`).toBeLessThanOrEqual(
        Math.max(start * (1 + MAX_GROWTH), start + 1),
      );
    }
  }
});

// The test above stays at the top of Home, so it never gets to the project pictures (P1.FX.25).
// Their textures are made near the work section and have to go with the page.
test('visits to the project pictures leave no textures behind', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.addInitScript(instrumentWebGl);
  await page.goto('/?fx=high&intro=off');
  const canvas = page.locator('#fx');
  await expect(canvas).toHaveAttribute('data-fx-status', /^(running|static|failed)$/, {
    timeout: 20_000,
  });
  test.skip((await canvas.getAttribute('data-fx-status')) !== 'running', 'No hardware WebGL2');

  const visit = async (): Promise<void> => {
    await page.locator('[data-picture]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-picture]')).toHaveAttribute('data-picture', 'webgl', {
      timeout: 10_000,
    });
    await navigate(page, 2);
  };
  for (let i = 0; i < PICTURE_WARM_UP; i += 1) await visit();
  const before = await sample(page, 'before');
  for (let i = 0; i < PICTURE_VISITS; i += 1) await visit();
  const after = await sample(page, 'after');
  console.log(
    `\nProject pictures, ${PICTURE_VISITS} visits: heap ${mb(before.heapBytes)} → ${mb(after.heapBytes)}, ` +
      `gpu ${mb(before.gpu.bytes)} → ${mb(after.gpu.bytes)}, textures ${before.gpu.counts['texture']} → ${after.gpu.counts['texture']}\n`,
  );
  expect(after.gpu.counts['texture']).toBe(before.gpu.counts['texture']);
  expect(growth(before.gpu.bytes, after.gpu.bytes)).toBeLessThanOrEqual(0.01);
  expect(growth(before.heapBytes, after.heapBytes)).toBeLessThanOrEqual(MAX_GROWTH);
});

// P6.REF.22: opt in to the same measurements on two revisions, outside the normal memory run.
// GPU figures describe commands and live resources, not driver utilization or GPU time.
if (process.env.FX_PROFILE === '1') {
  for (const tier of ['high', 'medium', 'low', 'static']) {
    test(`FX profile by section on ${tier}`, async ({ page }, info) => {
      test.setTimeout(120_000);
      if (info.project.name === 'pixel-7') await page.setViewportSize({ width: 375, height: 812 });
      await page.addInitScript(instrumentWebGl);
      await page.goto('/?fx=' + tier + '&intro=off');
      const live = tier !== 'static';
      await expect(page.locator('#fx')).toHaveAttribute(
        'data-fx-status',
        live ? 'running' : 'static',
        { timeout: 20000 },
      );
      if (live) await waitForHead(page);

      const session = await page.context().newCDPSession(page);
      await session.send('Performance.enable');
      const metrics = async () => {
        const { metrics } = await session.send('Performance.getMetrics');
        const duration = metrics.find((m) => m.name === 'TaskDuration')?.value;
        if (duration === undefined) throw new Error('Missing Chromium TaskDuration');
        return duration;
      };
      const screen = await page.locator('canvas#fx').evaluate((canvas: HTMLCanvasElement) => ({
        dpr: window.devicePixelRatio,
        width: canvas.width,
        height: canvas.height,
      }));
      const rows = [];
      const sections = [
        '[data-orbit="hero"]',
        '[data-orbit="clients"]',
        '[data-flight="on"]',
        '[data-orbit="work"]',
        '#services-title',
        '#estimate-teaser-title',
        '#testimonials-title',
        '#about-teaser-title',
        '#process-title',
        '#final-cta-title',
      ];
      try {
        for (const selector of sections) {
          const anchor = page.locator(selector);
          if (selector.startsWith('[data-flight') && !(await anchor.count())) continue;
          await anchor.evaluate((el) =>
            el.scrollIntoView({ block: 'center', behavior: 'instant' }),
          );
          await page.waitForTimeout(SETTLE_MS);
          const gpu = await gpuMemory(page);
          const start = await metrics();
          const { frames, ms } = await page.evaluate(async () => {
            const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
            const first = await frame();
            let frames = 0,
              ms = 0;
            while (ms < 2000) {
              ms = (await frame()) - first;
              frames++;
            }
            return { frames, ms };
          });
          const taskMs = 1000 * ((await metrics()) - start);
          const after = await gpuMemory(page);
          const draws = after.draws - gpu.draws;
          rows.push({
            selector,
            ms,
            frames,
            rafFps: (1000 * frames) / ms,
            taskMs,
            draws,
            glBytes: after.bytes,
            heapBytes: await heapBytes(page),
          });
          expect(draws > 0, selector).toBe(live);
        }
      } finally {
        await session.detach();
        await info.attach('fx-profile-' + tier, {
          body: JSON.stringify({ tier, viewport: page.viewportSize(), screen, rows }, null, 2),
          contentType: 'application/json',
        });
      }
    });
  }
}
