import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { safeErrorName, withErrorBoundary } from '@/server/errors';
import type { LogEvent } from '@/server/log';

const SECRET_INPUT = 'visitor@example.com wrote: my phone is +387 61 000 000';

describe('withErrorBoundary', () => {
  it('passes a normal response through untouched', async () => {
    const logs: LogEvent[] = [];
    const response = await withErrorBoundary(
      'x',
      () => new Response('ok', { status: 201 }),
      (e) => logs.push(e),
    );
    expect(response.status).toBe(201);
    expect(logs).toEqual([]);
  });

  it('turns a throw into a generic 500 with no message, stack or input', async () => {
    const logs: LogEvent[] = [];
    const response = await withErrorBoundary(
      'contact',
      () => {
        throw new TypeError(SECRET_INPUT);
      },
      (e) => logs.push(e),
    );
    const text = await response.text();
    expect(response.status).toBe(500);
    expect(JSON.parse(text)).toEqual({
      ok: false,
      error: { code: 'internal_error', message: 'Something went wrong. Please email me directly.' },
    });
    expect(text).not.toMatch(/visitor@|TypeError|stack|\.ts|at /);
  });

  it('catches rejected promises too and logs only the class name', async () => {
    const logs: LogEvent[] = [];
    await withErrorBoundary(
      'contact',
      () => Promise.reject(new RangeError(SECRET_INPUT)),
      (e) => logs.push(e),
    );
    expect(logs).toEqual([{ event: 'unhandled_error', endpoint: 'contact', name: 'RangeError' }]);
    expect(JSON.stringify(logs)).not.toContain('visitor@');
  });
});

describe('safeErrorName', () => {
  it('keeps plain class names and replaces everything else', () => {
    expect(safeErrorName(new TypeError('x'))).toBe('TypeError');
    expect(safeErrorName('visitor@example.com')).toBe('NonError');
    expect(safeErrorName(null)).toBe('NonError');
    const spoofed = new Error('x');
    spoofed.name = SECRET_INPUT;
    expect(safeErrorName(spoofed)).toBe('NonError');
  });
});

// Structural guard (AGENTS.md §6.5): server code logs only through `logEvent`, whose event type has
// no free-text fields, and never hands an error object, message or stack to a log or a response.
describe('server logging hygiene', () => {
  const roots = ['src/server', 'src/pages/api', 'src/pages/media'];

  function files(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? files(path) : /\.(ts|astro)$/.test(entry.name) ? [path] : [];
    });
  }

  const sources = roots.flatMap(files).map((path) => ({
    path: path.replaceAll('\\', '/'),
    code: readFileSync(path, 'utf8'),
  }));

  it('scans the server sources', () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  it('uses console only inside log.ts', () => {
    const offenders = sources
      .filter(({ path, code }) => !path.endsWith('server/log.ts') && /\bconsole\./.test(code))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('never reads error.stack or serialises a caught error', () => {
    const offenders = sources.filter(({ code }) => /\.stack\b/.test(code)).map(({ path }) => path);
    expect(offenders).toEqual([]);
  });
});
