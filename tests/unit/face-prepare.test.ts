import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  blenderArgs,
  blenderNames,
  findBlender,
  flagValue,
  isPrivateOutput,
  MAC_BLENDER,
  withoutFlag,
} from '../../scripts/face/prepare';

const REPO = '/repo';

describe('flag helpers', () => {
  it('reads both flag forms', () => {
    expect(flagValue(['--input', 'a.glb'], '--input')).toBe('a.glb');
    expect(flagValue(['--input=a.glb'], '--input')).toBe('a.glb');
    expect(flagValue(['--cut-below', '0.2'], '--input')).toBeUndefined();
  });

  it('removes a flag and its value, keeping the rest', () => {
    expect(withoutFlag(['--input', 'a', '--cut-below', '0.2', '--input=b'], '--input')).toEqual([
      '--cut-below',
      '0.2',
    ]);
  });
});

describe('isPrivateOutput', () => {
  it('allows content/intake/ and paths outside the repo', () => {
    expect(isPrivateOutput('/repo/content/intake/_raw/face.clean.glb', REPO)).toBe(true);
    expect(isPrivateOutput('/tmp/face.clean.glb', REPO)).toBe(true);
  });

  it('refuses every other path in the repo, so a cleaned head cannot be committed', () => {
    expect(isPrivateOutput('/repo/src/assets/fx/face.clean.glb', REPO)).toBe(false);
    expect(isPrivateOutput('/repo/face.clean.glb', REPO)).toBe(false);
    expect(isPrivateOutput('/repo/content/intake', REPO)).toBe(false);
    expect(isPrivateOutput('/repo/content/intake-copy/face.glb', REPO)).toBe(false);
    expect(isPrivateOutput('/repo/content/intake/../face.glb', REPO)).toBe(false);
  });
});

describe('findBlender', () => {
  const has =
    (...paths: string[]) =>
    (path: string) =>
      paths.includes(path);

  it('prefers $BLENDER and does not fall back when it is wrong', () => {
    expect(findBlender({ BLENDER: '/opt/b', PATH: '/usr/bin' }, has('/opt/b'))).toBe('/opt/b');
    expect(findBlender({ BLENDER: '/missing' }, has(MAC_BLENDER))).toBeUndefined();
  });

  it('then searches PATH, then the macOS app bundle', () => {
    // PATH separator and joined paths follow the OS the test runs on.
    const onPath = join('/b', 'blender');
    const path = ['/a', '/b'].join(delimiter);
    expect(findBlender({ PATH: path }, has(onPath, MAC_BLENDER), 'darwin')).toBe(onPath);
    expect(findBlender({ PATH: '/a' }, has(MAC_BLENDER), 'darwin')).toBe(MAC_BLENDER);
    expect(findBlender({}, has(), 'darwin')).toBeUndefined();
  });

  it('finds blender.exe on Windows', () => {
    const exe = join('/b', 'blender.exe');
    expect(findBlender({ PATH: '/b' }, has(exe), 'win32')).toBe(exe);
    expect(blenderNames('win32')).toEqual(['blender.exe', 'blender']);
    expect(blenderNames('darwin')).toEqual(['blender']);
  });
});

describe('blenderArgs', () => {
  it('runs headless, without user add-ons, and fails on a Python error', () => {
    const args = blenderArgs('in.glb', 'out.glb', ['--cut-below', '0.2']);
    expect(args.slice(0, 4)).toEqual([
      '--background',
      '--factory-startup',
      '--python-exit-code',
      '1',
    ]);
    expect(args.slice(args.indexOf('--'))).toEqual([
      '--',
      '--input',
      'in.glb',
      '--output',
      'out.glb',
      '--cut-below',
      '0.2',
    ]);
  });
});

// The pipeline itself needs Blender, which only runs locally (tech.md §2, face pipeline); CI skips
// this block. The input is a synthetic head with known geometry (tests/fixtures/face).
const blender = findBlender();

interface Report {
  islands_removed: number;
  island_faces_removed: number;
  neck_height: number;
  head_height: number;
  cut_height: number;
  scale: number;
  nose_tip: [number, number, number];
  decimate_ratio: number;
  output_triangles: number;
  texture: string;
  bounds_min: [number, number, number];
  bounds_max: [number, number, number];
}

describe.skipIf(!blender)('prepare.py on a synthetic head', { timeout: 120_000 }, () => {
  let dir: string;
  let input: string;

  const run = (name: string, extra: string[] = []): Report => {
    const output = join(dir, `${name}.glb`);
    execFileSync(
      process.execPath,
      ['scripts/face/prepare.ts', '--input', input, '--output', output, ...extra],
      {
        stdio: 'pipe',
      },
    );
    expect(existsSync(output)).toBe(true);
    return JSON.parse(readFileSync(`${output}.report.json`, 'utf8')) as Report;
  };

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'face-prepare-'));
    input = join(dir, 'synthetic.glb');
    execFileSync(
      blender ?? '',
      [
        '--background',
        '--factory-startup',
        '--python-exit-code',
        '1',
        '--python',
        'tests/fixtures/face/synthetic-head.py',
        '--',
        input,
      ],
      { stdio: 'pipe' },
    );
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('cleans, finds the neck, centers on the nose and scales the head to 1', () => {
    const report = run('clean');

    // The floater tetrahedron is gone.
    expect(report.islands_removed).toBe(1);
    expect(report.island_faces_removed).toBe(4);

    // Neck is on the 0.22-0.29 plateau, not the open bottom edge of the shoulders.
    expect(report.neck_height).toBeGreaterThan(0.21);
    expect(report.neck_height).toBeLessThan(0.3);
    expect(report.head_height).toBeCloseTo(0.48 - report.neck_height, 3);
    expect(report.scale).toBeCloseTo(1 / report.head_height, 3);

    // Nose tip: centered left/right, at the head center height, in front of the head.
    const [noseX, noseY, noseZ] = report.nose_tip;
    expect(noseX).toBeCloseTo(0, 3);
    expect(noseY).toBeCloseTo(0.38, 2);
    expect(noseZ).toBeGreaterThan(0.12);

    // After centering and scaling: crown and cut plane land where the geometry says.
    const [minX, minY] = report.bounds_min;
    const [maxX, maxY] = report.bounds_max;
    expect(maxY).toBeCloseTo((0.48 - noseY) * report.scale, 2);
    expect(minY).toBeCloseTo((report.cut_height - noseY) * report.scale, 2);
    expect(minX).toBeCloseTo(-maxX, 3);

    // Already under the triangle budget, so no decimation; only the base color texture is kept.
    expect(report.decimate_ratio).toBe(1);
    expect(report.texture).toBe('albedo');
  });

  it('decimates to the triangle budget', () => {
    const report = run('small', ['--max-triangles', '1000']);
    expect(report.decimate_ratio).toBeLessThan(1);
    expect(report.output_triangles).toBeLessThanOrEqual(1100);
  });

  it('refuses an output inside the repo but outside content/intake/', () => {
    expect(() =>
      execFileSync(
        process.execPath,
        ['scripts/face/prepare.ts', '--input', input, '--output', 'src/face.clean.glb'],
        { stdio: 'pipe' },
      ),
    ).toThrow(/refusing to write biometric data/);
    expect(existsSync('src/face.clean.glb')).toBe(false);
  });
});
