import { existsSync, globSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// The files behind `videos` in the project frontmatter (P2.WORK.07, ADR-029). The schema checks only
// the name, so a typo or a video that an iPhone cannot start would otherwise reach the site.
const VIDEO_DIR = 'public/video';
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

const frontmatter = globSync('src/content/projects/*/index.mdx')
  .map((path) => readFileSync(path, 'utf8'))
  .join('\n');
// Videos without a project (P2.WORK.05).
const standalone = globSync('src/content/videos/*.json').map(
  (path) => JSON.parse(readFileSync(path, 'utf8')) as { file: string; subtitles?: string },
);
const used = [
  ...[...frontmatter.matchAll(/^\s+(?:- file|subtitles): (\S+\.(?:mp4|vtt))$/gm)].map(
    (match) => match[1] ?? '',
  ),
  ...standalone.flatMap(({ file, subtitles }) => (subtitles ? [file, subtitles] : [file])),
];
const files = readdirSync(VIDEO_DIR);

/** Names of the top-level MP4 boxes, in file order. */
function boxes(file: Buffer): string[] {
  const names: string[] = [];
  for (let offset = 0; offset + 8 <= file.length;) {
    const size = file.readUInt32BE(offset);
    names.push(file.toString('latin1', offset + 4, offset + 8));
    if (size < 8) break;
    offset += size;
  }
  return names;
}

describe('project videos', () => {
  it('exist for every entry, and no file is left without a page', () => {
    expect(used.length).toBeGreaterThan(0);
    for (const file of used) expect(existsSync(join(VIDEO_DIR, file)), file).toBe(true);
    expect(files.filter((file) => !used.includes(file))).toEqual([]);
    expect(new Set(used).size, 'a video is listed twice').toBe(used.length);
  });

  it.each(files.filter((file) => file.endsWith('.mp4')))(
    '%s fits a static asset and has its index first',
    (name) => {
      const file = readFileSync(join(VIDEO_DIR, name));
      expect(file.length).toBeLessThanOrEqual(MAX_ASSET_BYTES);
      const order = boxes(file);
      expect(order.indexOf('moov')).toBeGreaterThan(-1);
      expect(order.indexOf('moov')).toBeLessThan(order.indexOf('mdat'));
      // H.264, the codec every iPhone plays.
      expect(file.includes('avc1')).toBe(true);
    },
  );
});
