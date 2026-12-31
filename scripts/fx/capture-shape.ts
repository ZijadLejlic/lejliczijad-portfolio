// Captures the still of a page shape (P5.UP.15, src/components/layout/PageShape.astro): what the box
// shows where the FX does not run. It is taken from the page itself, on black, so the page can blend
// it in like the live particles (mix-blend-mode: screen). The still has the proportions into which
// the shader fits the shape, so `background-size: contain` puts it where the particles would be.
//
// Output is a lossless PNG; encode it to AVIF with any encoder (≤ 40 KB) and commit the result as
// src/assets/fx/<still>-poster.avif.
//
// Usage: node scripts/fx/capture-shape.ts <still> <out-dir> [base-url]
//   e.g. node scripts/fx/capture-shape.ts windows .output/fx   (default http://localhost:4321)
//   <still> is one of STILLS below. A logo needs none: its box holds the image itself.
// Needs `pnpm dev` running and a real GPU. PLAYWRIGHT_CHANNEL=msedge|chrome uses an installed browser
// instead of Playwright's own.

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

interface Still {
  page: string;
  shape: string;
  /** Proportions of the shape: its *_FIT in src/fx/shaders/page-shapes.glsl. */
  width: number;
  height: number;
  /** Width of the browser window; the path is tall below 1024 px and wide from there up. */
  viewport?: number;
  scale?: number;
  settleMs?: number;
}
// The light has reached the last stop of the path after about 7 s and rests there for a moment.
const PATH_SETTLE_MS = 7300;
const STILLS: Readonly<Record<string, Still>> = {
  windows: { page: 'work', shape: 'windows', width: 2.7, height: 2.04 },
  layers: { page: 'services', shape: 'layers', width: 2.7, height: 2.25 },
  bars: { page: 'estimate', shape: 'bars', width: 2.8, height: 2.3 },
  calendar: { page: 'contact', shape: 'calendar', width: 2.5, height: 2.15 },
  'path-wide': {
    page: 'process',
    shape: 'path',
    width: 2.8,
    height: 1.7,
    settleMs: PATH_SETTLE_MS,
  },
  'path-tall': {
    page: 'process',
    shape: 'path',
    width: 0.42,
    height: 1,
    viewport: 768,
    scale: 2,
    settleMs: PATH_SETTLE_MS,
  },
};
const SCALE = 1.6;
// The shape forms in 1.6 s.
const SETTLE_MS = 4000;

const [name = '', out, baseUrl = 'http://localhost:4321'] = process.argv.slice(2);
const still = STILLS[name];
if (!still || !out) {
  const names = Object.keys(STILLS).join('|');
  console.error(`Usage: node scripts/fx/capture-shape.ts <${names}> <out-dir> [base-url]`);
  process.exit(1);
}
const outDir = resolve(out);
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL,
  // A window in the background draws no frames, so this one has none; it still uses the GPU.
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({
    viewport: { width: still.viewport ?? 1440, height: 900 },
    deviceScaleFactor: still.scale ?? SCALE,
    reducedMotion: 'no-preference',
  });
  await page.goto(`${baseUrl}/${still.page}?fx=high`);
  await page.addStyleTag({
    content: `
      html { background: #000 !important; }
      body { background: transparent !important; }
      body * { visibility: hidden !important; }
      #fx { visibility: visible !important; }`,
  });
  await page.locator('#fx[data-fx-status="running"]').waitFor({ state: 'attached' });
  await page.waitForTimeout(still.settleMs ?? SETTLE_MS);
  const box = await page.locator(`[data-fx-shape='${still.shape}']`).boundingBox();
  if (!box) throw new Error(`No box for the shape "${still.shape}" on /${still.page}.`);
  const unit = Math.min(box.width / still.width, box.height / still.height);
  const width = still.width * unit;
  const height = still.height * unit;
  const file = resolve(outDir, `${name}-poster.png`);
  await page.screenshot({
    path: file,
    clip: {
      x: box.x + (box.width - width) / 2,
      y: box.y + (box.height - height) / 2,
      width,
      height,
    },
  });
  console.log(`wrote ${file}`);
} finally {
  await browser.close();
}
