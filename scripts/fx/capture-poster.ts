// Captures the source frames for the static vortex poster (P1.FX.03, tech.md §7.1).
//
// The poster is a still of the real vortex, so it is taken from the dev scene `/_dev/fx?scene=vortex`
// in a headed Chromium with a real GPU (headless Chromium falls back to software GL, and the FX
// capability check then reports `static`, so nothing would render). Output is lossless PNG; encode
// it to AVIF with any encoder and commit the result to src/assets/fx/ (steps: docs/design/p1-fx-03).
//
// Usage: node scripts/fx/capture-poster.ts <out-dir> [base-url]   (default http://localhost:4321)
// Needs `pnpm dev` running and a display.

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

interface Frame {
  name: string;
  width: number;
  height: number;
}

// Landscape covers desktops and tablets in landscape; portrait covers phones. The page uses
// `background-size: cover`, so both are cropped, never stretched.
const FRAMES: readonly Frame[] = [
  { name: 'vortex-poster-landscape', width: 1920, height: 1080 },
  { name: 'vortex-poster-portrait', width: 1080, height: 1920 },
];

// Particles need a few seconds to spread into the steady disk the live canvas shows.
const SETTLE_MS = 10_000;

const outDir = resolve(process.argv[2] ?? '');
const baseUrl = process.argv[3] ?? 'http://localhost:4321';
if (!process.argv[2]) {
  console.error('Usage: node scripts/fx/capture-poster.ts <out-dir> [base-url]');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ headless: false });
try {
  for (const frame of FRAMES) {
    const page = await browser.newPage({
      viewport: { width: frame.width, height: frame.height },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    });
    await page.goto(`${baseUrl}/_dev/fx?scene=vortex&fx=high&panel=off`);
    // The poster is the vortex only: no site header, no Astro dev toolbar, and not the current
    // poster itself (it would show through under the live canvas).
    await page.addStyleTag({
      content: 'header, astro-dev-toolbar, [data-fx-poster] { display: none !important; }',
    });
    await page.waitForTimeout(SETTLE_MS);
    const file = resolve(outDir, `${frame.name}.png`);
    await page.screenshot({ path: file });
    console.log(`wrote ${file}`);
    await page.close();
  }
} finally {
  await browser.close();
}
