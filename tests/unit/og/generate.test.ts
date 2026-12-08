import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import tokensCss from '@/styles/tokens.css?raw';

import {
  decodeEntities,
  generateOgImages,
  outputFile,
  readOgRequest,
} from '../../../scripts/og/generate.ts';
import { OG_COLORS, vortexSvg } from '../../../scripts/og/render.ts';

const SITE = 'https://lejliczijad.com';

const page = (meta: Record<string, string>): string =>
  `<!doctype html><html><head>${Object.entries(meta)
    .map(([property, content]) => `<meta property="${property}" content="${content}">`)
    .join('')}</head><body></body></html>`;

/** Width and height from a PNG's IHDR chunk. */
function pngSize(png: Uint8Array): [number, number] {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return [view.getUint32(16), view.getUint32(20)];
}

describe('decodeEntities', () => {
  it('undoes attribute escaping', () => {
    expect(decodeEntities('Contact &amp; Book &quot;now&quot; &#39;x&#39; &#x27;y&#x27;')).toBe(
      `Contact & Book "now" 'x' 'y'`,
    );
    expect(decodeEntities('&unknown; &#xZZ;')).toBe('&unknown; &#xZZ;');
  });
});

describe('readOgRequest', () => {
  it('reads the card a page asks for', () => {
    const html = page({
      'og:title': 'Contact &amp; Book a Call — Zijad Lejlić',
      'og:description': 'Book a call.',
      'og:url': `${SITE}/contact`,
      'og:image': `${SITE}/og/contact.png`,
    });
    expect(readOgRequest(html, SITE)).toEqual({
      image: '/og/contact.png',
      page: '/contact',
      template: 'page',
      title: 'Contact & Book a Call — Zijad Lejlić',
      description: 'Book a call.',
    });
  });

  it('ignores pages without a generated og:image', () => {
    expect(readOgRequest(page({ 'og:title': 'X' }), SITE)).toBeNull();
    expect(readOgRequest(page({ 'og:image': `${SITE}/images/cover.png` }), SITE)).toBeNull();
    expect(readOgRequest(page({ 'og:image': 'https://evil.example/og/x.png' }), SITE)).toBeNull();
  });

  it('fails when a generated image has no title or url', () => {
    expect(() => readOgRequest(page({ 'og:image': `${SITE}/og/x.png` }), SITE)).toThrow(
      /og:title and og:url/,
    );
  });
});

describe('outputFile', () => {
  it('keeps every image inside <out>/og', () => {
    expect(outputFile('/out', '/og/work/avicena.png')).toBe(
      resolve('/out', 'og', 'work', 'avicena.png'),
    );
    expect(() => outputFile('/out', '/og/../index.html')).toThrow(/outside/);
  });
});

describe('render', () => {
  it('uses the colours from tokens.css', () => {
    const token = (name: string) =>
      new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokensCss)?.[1]?.toUpperCase();
    expect(OG_COLORS.bg).toBe(token('bg'));
    expect(OG_COLORS.text).toBe(token('text'));
    expect(OG_COLORS.textMuted).toBe(token('text-muted'));
    expect(OG_COLORS.accent).toBe(token('accent'));
  });

  it('draws the same vortex every time', () => {
    expect(vortexSvg()).toBe(vortexSvg());
  });
});

describe('generateOgImages', () => {
  it('writes one 1200×630 PNG per page and rejects two pages sharing an image', async () => {
    const out = mkdtempSync(join(tmpdir(), 'og-'));
    try {
      const meta = (path: string, image: string) =>
        page({
          'og:title': `${path} — Zijad Lejlić`,
          'og:url': `${SITE}${path}`,
          'og:image': `${SITE}${image}`,
        });
      writeFileSync(join(out, 'index.html'), meta('/', '/og/index.png'));
      mkdirSync(join(out, 'work'));
      writeFileSync(
        join(out, 'work', 'avicena.html'),
        meta('/work/avicena', '/og/work/avicena.png'),
      );
      writeFileSync(join(out, '404.html'), page({ 'og:title': '404' }));

      const done = await generateOgImages(out, SITE);
      expect(done.map((request) => request.image).sort()).toEqual([
        '/og/index.png',
        '/og/work/avicena.png',
      ]);
      const png = readFileSync(join(out, 'og', 'work', 'avicena.png'));
      expect(pngSize(png)).toEqual([1200, 630]);

      writeFileSync(join(out, 'copy.html'), meta('/copy', '/og/index.png'));
      await expect(generateOgImages(out, SITE)).rejects.toThrow(/both use \/og\/index\.png/);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 30_000);
});
