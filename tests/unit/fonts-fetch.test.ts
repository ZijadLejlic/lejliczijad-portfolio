import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  download,
  extractCommand,
  type FontSource,
  missingFonts,
  sha256,
  verifyFont,
} from '../../scripts/fonts/fetch';

const BYTES = new TextEncoder().encode('font bytes');
const FONT: FontSource = {
  file: 'Test-Regular.woff2',
  family: 'satoshi',
  entry: 'Test/Test-Regular.woff2',
  sha256: sha256(BYTES),
};

describe('verifyFont', () => {
  it('accepts the exact pinned bytes', () => {
    expect(() => verifyFont(FONT, BYTES)).not.toThrow();
  });

  it('rejects changed bytes and names the file', () => {
    const changed = new TextEncoder().encode('font bytez');
    expect(() => verifyFont(FONT, changed)).toThrow(/Test-Regular\.woff2: SHA-256 mismatch/);
  });
});

describe('missingFonts', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'fonts-test-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('lists a font that is not on disk', () => {
    expect(missingFonts(dir, [FONT])).toEqual([FONT]);
  });

  it('skips a font whose bytes match', () => {
    writeFileSync(join(dir, FONT.file), BYTES);
    expect(missingFonts(dir, [FONT])).toEqual([]);
  });

  it('lists a font whose bytes do not match, so it is downloaded again', () => {
    writeFileSync(join(dir, FONT.file), 'corrupt');
    expect(missingFonts(dir, [FONT])).toEqual([FONT]);
  });
});

describe('extractCommand', () => {
  it('uses unzip on macOS and Linux', () => {
    expect(extractCommand('/tmp/f.zip', 'A/B.woff2', 'darwin')).toEqual([
      'unzip',
      ['-p', '/tmp/f.zip', 'A/B.woff2'],
    ]);
    expect(extractCommand('/tmp/f.zip', 'A/B.woff2', 'linux')[0]).toBe('unzip');
  });

  it('uses the bsdtar that ships with Windows, by full path', () => {
    expect(extractCommand('C:\\t\\f.zip', 'A/B.woff2', 'win32', 'C:\\Windows')).toEqual([
      'C:\\Windows\\System32\\tar.exe',
      ['-xOf', 'C:\\t\\f.zip', 'A/B.woff2'],
    ]);
  });
});

describe('download', () => {
  const URL = 'https://fonts.test/satoshi';
  const NO_WAIT = [0, 0];
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('tries again after a 502 and a network error', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(new Response(BYTES));
    expect(await download(URL, NO_WAIT)).toEqual(BYTES);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('fails with the status once the retries are used up', async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 502 }));
    await expect(download(URL, NO_WAIT)).rejects.toThrow(/failed with HTTP 502/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not try again on a 404', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));
    await expect(download(URL, NO_WAIT)).rejects.toThrow(/failed with HTTP 404/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
