// Captures the still of a page shape (P5.UP.15, src/components/layout/PageShape.astro): what the box
// shows where the FX does not run. It is taken from the page itself, on black, so the page can blend
// it in like the live particles (mix-blend-mode: screen). The still has the proportions into which
// the shader fits the shape, so `background-size: contain` puts it where the particles would be.
//
// Output is a lossless PNG; encode it to AVIF with any encoder (≤ 40 KB) and commit the result as
// src/assets/fx/<shape>-poster.avif.
//
// Usage: node scripts/fx/capture-shape.ts <page> <shape> <out-dir> [base-url]
//   e.g. node scripts/fx/capture-shape.ts work windows .output/fx   (default http://localhost:4321)
// Needs `pnpm dev` running and a real GPU. PLAYWRIGHT_CHANNEL=msedge|chrome uses an installed browser
// instead of Playwright's own.

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

// WINDOWS_FIT in src/fx/shaders/page-shapes.glsl.
const FIT = { width: 2.7, height: 2.04 };
const SCALE = 1.6;
// The shape forms in 1.6 s.
const SETTLE_MS = 4000;

const [path, shape, out, baseUrl = 'http://localhost:4321'] = process.argv.slice(2);
if (!path || !shape || !out) {
  console.error('Usage: node scripts/fx/capture-shape.ts <page> <shape> <out-dir> [base-url]');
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
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: SCALE,
    reducedMotion: 'no-preference',
  });
  await page.goto(`${baseUrl}/${path}?fx=high`);
  await page.addStyleTag({
    content: `
      html { background: #000 !important; }
      body { background: transparent !important; }
      body * { visibility: hidden !important; }
      #fx { visibility: visible !important; }`,
  });
  await page.locator('#fx[data-fx-status="running"]').waitFor({ state: 'attached' });
  await page.waitForTimeout(SETTLE_MS);
  const box = await page.locator(`[data-fx-shape='${shape}']`).boundingBox();
  if (!box) throw new Error(`No box for the shape "${shape}" on /${path}.`);
  const unit = Math.min(box.width / FIT.width, box.height / FIT.height);
  const width = FIT.width * unit;
  const height = FIT.height * unit;
  const file = resolve(outDir, `${shape}-poster.png`);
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
