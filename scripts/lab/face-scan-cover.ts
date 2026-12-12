// Cover image of the "Face scan explained" Lab experiment (P2.PAGES.09): the public point cloud
// (src/assets/fx/face.bin) drawn by the same 2D renderer as the page, turned a little, with the
// side light and rim, on the card surface color. Deterministic: same face.bin, same PNG.
//
//   node scripts/lab/face-scan-cover.ts
//
// Plain Node (type stripping), so imports are relative and the PNG encoder is a few lines of zlib.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

import {
  cloudBounds,
  fitView,
  parseHexColor,
  renderCloud,
} from '../../src/components/lab/face-scan-render.ts';
import { decodeFaceBin } from '../../src/fx/face/format.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'src/content/lab/images/face-scan-explained.png');
const WIDTH = 1600;
const HEIGHT = 1000;
/** About 25° to the viewer's right, so the light and rim read. */
const YAW = 0.44;

function token(name: string): string {
  const css = readFileSync(resolve(ROOT, 'src/styles/tokens.css'), 'utf8');
  const match = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!match?.[1]) throw new Error(`Token ${name} not found in tokens.css.`);
  return match[1];
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = (CRC_TABLE[(c ^ byte) & 255] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** RGB PNG, 8 bits per channel, no filter. */
function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 3 + 1)] = 0;
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ]);
}

const face = decodeFaceBin(new Uint8Array(readFileSync(resolve(ROOT, 'src/assets/fx/face.bin'))));
const count = face.luminance.length;
const palette = {
  text: parseHexColor(token('--color-text')),
  muted: parseHexColor(token('--color-text-muted')),
  accent: parseHexColor(token('--color-accent')),
};
const background = parseHexColor(token('--color-surface-1'));
const view = fitView(WIDTH, HEIGHT, cloudBounds(face.positions, count), 2);
const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
renderCloud(
  face,
  {
    count,
    yaw: YAW,
    pitch: 0,
    intensity: 1,
    brightness: true,
    depthFade: true,
    light: true,
    rim: true,
    occlusion: true,
    slice: 0,
  },
  view,
  palette,
  rgba,
);

// Composite over the surface color: the renderer's alpha is how much light a pixel holds.
const rgb = new Uint8Array(WIDTH * HEIGHT * 3);
for (let i = 0; i < WIDTH * HEIGHT; i += 1) {
  const a = (rgba[i * 4 + 3] ?? 0) / 255;
  for (let c = 0; c < 3; c += 1) {
    const fg = (rgba[i * 4 + c] ?? 0) / 255;
    rgb[i * 3 + c] = Math.round(((background[c] ?? 0) * (1 - a) + fg * a) * 255);
  }
}
writeFileSync(OUT, encodePng(WIDTH, HEIGHT, rgb));
console.log(`Wrote ${OUT}`);
