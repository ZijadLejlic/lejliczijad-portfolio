import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { site } from '@/data/site';
import { buildManifest, ICON_LINKS, THEME_COLOR } from '@/lib/seo/icons';

import { MARK_COLORS, markSvg } from '../../../../scripts/favicon/mark.ts';

const publicFile = (name: string) =>
  readFileSync(new URL(`../../../../public/${name}`, import.meta.url));
const tokensCss = readFileSync(
  new URL('../../../../src/styles/tokens.css', import.meta.url),
  'utf8',
);

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file: Buffer) {
  expect(file.subarray(1, 4).toString()).toBe('PNG');
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
}

describe('colours', () => {
  it('match tokens.css', () => {
    const token = (name: string) =>
      new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokensCss)?.[1]?.toUpperCase();
    expect(THEME_COLOR.toUpperCase()).toBe(token('bg'));
    expect(MARK_COLORS.bg.toUpperCase()).toBe(token('bg'));
    expect(MARK_COLORS.text.toUpperCase()).toBe(token('text'));
    expect(MARK_COLORS.accent.toUpperCase()).toBe(token('accent'));
  });
});

describe('icon files in public/', () => {
  it('has every size the head tags and the manifest promise', () => {
    expect(pngSize(publicFile('favicon-32.png'))).toEqual({ width: 32, height: 32 });
    expect(pngSize(publicFile('apple-touch-icon.png'))).toEqual({ width: 180, height: 180 });
    expect(pngSize(publicFile('icon-192.png'))).toEqual({ width: 192, height: 192 });
    expect(pngSize(publicFile('icon-512.png'))).toEqual({ width: 512, height: 512 });
    expect(pngSize(publicFile('icon-maskable-512.png'))).toEqual({ width: 512, height: 512 });
  });

  it('serves favicon.ico as an icon holding the 32 px PNG', () => {
    const ico = publicFile('favicon.ico');
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(1);
    expect(pngSize(ico.subarray(22))).toEqual({ width: 32, height: 32 });
  });

  it('keeps favicon.svg equal to what the generator draws', () => {
    expect(publicFile('favicon.svg').toString()).toBe(markSvg('tile'));
  });

  it('has every file that ICON_LINKS points to', () => {
    for (const link of ICON_LINKS) expect(() => publicFile(link.href.slice(1))).not.toThrow();
  });
});

describe('buildManifest', () => {
  const manifest = buildManifest();

  it('names the site and starts at the root', () => {
    expect(manifest.short_name).toBe(site.name);
    expect(manifest.start_url).toBe('/');
    expect(manifest.theme_color).toBe(THEME_COLOR);
  });

  it('lists only icons that exist, with their real size', () => {
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      const { width } = pngSize(publicFile(icon.src.slice(1)));
      expect(icon.sizes).toBe(`${width}x${width}`);
    }
  });
});
