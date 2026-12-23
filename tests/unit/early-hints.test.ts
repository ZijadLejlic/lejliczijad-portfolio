import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { addLinkToHeaders, linkHeader, writeEarlyHints } from '../../scripts/perf/early-hints';

const preload = (href: string): string =>
  `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin="anonymous">`;

describe('early hints', () => {
  let dir = '';
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = '';
  });

  it('writes one Link header with every preloaded font once, without dev pages', () => {
    dir = mkdtempSync(join(tmpdir(), 'hints-'));
    mkdirSync(join(dir, '_dev'));
    writeFileSync(join(dir, 'index.html'), preload('/_astro/b.woff2') + preload('/_astro/a.woff2'));
    writeFileSync(join(dir, 'about.html'), preload('/_astro/a.woff2'));
    writeFileSync(join(dir, '_dev', 'ui.html'), preload('/_astro/dev.woff2'));
    writeFileSync(join(dir, '_headers'), '/*\n  X-Frame-Options: DENY\n');

    expect(writeEarlyHints(dir)).toEqual(['/_astro/a.woff2', '/_astro/b.woff2']);
    expect(readFileSync(join(dir, '_headers'), 'utf8')).toBe(
      `/*\n  Link: ${linkHeader(['/_astro/a.woff2', '/_astro/b.woff2'])}\n  X-Frame-Options: DENY\n`,
    );
  });

  it('asks for a CORS font preload, so the browser reuses it for @font-face', () => {
    expect(linkHeader(['/f.woff2'])).toBe(
      '</f.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin',
    );
  });

  it('fails without a /* block or without any preload', () => {
    expect(() => addLinkToHeaders('/_astro/*\n', 'x')).toThrow('/*');
    dir = mkdtempSync(join(tmpdir(), 'hints-'));
    writeFileSync(join(dir, 'index.html'), '<p></p>');
    expect(() => writeEarlyHints(dir)).toThrow('No font preload');
  });
});
