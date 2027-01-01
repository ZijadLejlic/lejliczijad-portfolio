// Contrast measuring for FX specs (P1.FX.12, P1.FACE.10): the glyphs of the measured blocks are
// made transparent, then the brightest pixel behind each block's text is read from a screenshot.
import type { Locator, Page } from '@playwright/test';

import type { Rgb } from '@/lib/contrast';

/**
 * CSS that hides the glyphs (and any backgrounds or borders) of the blocks matching `selector`.
 * Without transitions: a link fades its colour, so a quick screenshot would measure the glyphs.
 */
export function hideGlyphs(selector: string): string {
  return `
  ${selector}, ${selector} * {
    color: transparent !important;
    transition: none !important;
    background: none !important;
    text-decoration: none !important;
    border-color: transparent !important;
  }`;
}

/**
 * Adds test-only CSS to the page. Not `page.addStyleTag`: the page CSP blocks inline <style>
 * elements (P3.SEC.02), while a constructed stylesheet is CSSOM, which CSP does not govern.
 */
export async function addTestStyles(page: Page, css: string): Promise<void> {
  await page.evaluate((text) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }, css);
}

export interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Brightest pixel (by WCAG luminance) inside each clip of one viewport screenshot, decoded in the
 * page. One screenshot per frame keeps the test fast where WebGL runs on the CPU (CI).
 */
export async function brightestPixels(page: Page, png: Buffer, clips: Clip[]): Promise<Rgb[]> {
  return page.evaluate(
    async ({ base64, regions }) => {
      // Not fetch() of a data: URL: the page CSP (connect-src 'self') blocks it (P3.SEC.02).
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const blob = new Blob([bytes], { type: 'image/png' });
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No 2D context');
      context.drawImage(bitmap, 0, 0);
      // Screenshots are in device pixels; clips are in CSS px.
      const scale = bitmap.width / innerWidth;
      const lin = (c: number) => {
        const v = c / 255;
        return v <= 0.040_45 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return regions.map((clip) => {
        const x = Math.floor(clip.x * scale);
        const y = Math.floor(clip.y * scale);
        const w = Math.max(1, Math.min(Math.ceil(clip.width * scale), bitmap.width - x));
        const h = Math.max(1, Math.min(Math.ceil(clip.height * scale), bitmap.height - y));
        const { data } = context.getImageData(x, y, w, h);
        let best: [number, number, number] = [0, 0, 0];
        let bestL = -1;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] ?? 0;
          const g = data[i + 1] ?? 0;
          const b = data[i + 2] ?? 0;
          const l = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
          if (l > bestL) {
            bestL = l;
            best = [r, g, b];
          }
        }
        return best;
      });
    },
    { base64: png.toString('base64'), regions: clips },
  );
}

/** Box of the block's content, the area the shield tracker covers (src/fx/vortex/shields.ts). */
export async function contentBox(block: Locator): Promise<Clip | null> {
  return block.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const box = range.getBoundingClientRect();
    // Only what is on screen can be captured (glyphs may overhang a viewport edge).
    const left = Math.max(box.left, 0);
    const top = Math.max(box.top, 0);
    const right = Math.min(box.right, innerWidth);
    const bottom = Math.min(box.bottom, innerHeight);
    return right > left && bottom > top
      ? { x: left, y: top, width: right - left, height: bottom - top }
      : null;
  });
}
