// Writes the favicon set into public/ (P1.SEO.04, tech.md §12.3): `pnpm favicons`. The output is
// committed, so a normal build never needs to run this; rerun it when the mark changes.
// Build-time only (Node): resvg never reaches the browser or the Worker (ADR-018).

import { mkdirSync, writeFileSync } from 'node:fs';

import { Resvg } from '@resvg/resvg-js';

import { markSvg, type MarkVariant } from './mark.ts';

const OUT = new URL('../../public/', import.meta.url);

function png(variant: MarkVariant, size: number): Buffer {
  return Buffer.from(
    new Resvg(markSvg(variant), { fitTo: { mode: 'width', value: size } }).render().asPng(),
  );
}

/** ICO container holding one PNG image (valid since Windows Vista and in every browser). */
export function icoFromPng(image: Buffer, size: number): Buffer {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(size, 6); // width
  header.writeUInt8(size, 7); // height
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(image.length, 14);
  header.writeUInt32LE(22, 18); // image offset
  return Buffer.concat([header, image]);
}

const files: Array<[string, Buffer | string]> = [
  ['favicon.svg', markSvg('tile')],
  ['favicon-32.png', png('tile', 32)],
  ['favicon.ico', icoFromPng(png('tile', 32), 32)],
  ['apple-touch-icon.png', png('full', 180)],
  ['icon-192.png', png('tile', 192)],
  ['icon-512.png', png('tile', 512)],
  ['icon-maskable-512.png', png('maskable', 512)],
];

mkdirSync(OUT, { recursive: true });
for (const [name, data] of files) {
  writeFileSync(new URL(name, OUT), data);
  console.warn(`wrote public/${name}`);
}
