import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { compactShader, fxShaders } from '../../../scripts/perf/fx-shaders';

const directory = resolve('src/fx/shaders').replaceAll('\\', '/');
const shaders = readdirSync(directory).filter((name) => name.endsWith('.glsl'));

describe('production shader sources', () => {
  it.each(shaders)('preserves all code and directive lines in %s', (name) => {
    const path = directory + '/' + name;
    const source = readFileSync(path, 'utf8');
    const lines = source
      .replace(/\/\/[^\n]*/g, '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    expect(compactShader(source)).toBe(lines.join('\n') + '\n');
    expect(fxShaders.load(path + '?raw')).toBe(
      `export default ${JSON.stringify(compactShader(source))};`,
    );
    expect(fxShaders.load(path)).toBeNull();
  });

  it('leaves unrelated files, block comments and continuations alone', () => {
    expect(fxShaders.load('/other/shader.glsl?raw')).toBeNull();
    expect(fxShaders.load(directory + '/../other.glsl?raw')).toBeNull();
    for (const text of ['/* // */ float x;', '#define VALUE \\\n1'])
      expect(compactShader(text)).toBe(text);
  });
});
