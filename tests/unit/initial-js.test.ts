import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  analyzeBuild,
  containsThree,
  inlineModules,
  scriptUrls,
  staticImports,
} from '../../scripts/checks/initial-js';

describe('staticImports', () => {
  it('finds minified static imports and re-exports', () => {
    const code =
      'import{a as e}from"./a.js";import"./b.js";export*from"./c.js";export{x}from"./d.js";';
    expect(staticImports(code)).toEqual(['./a.js', './b.js', './c.js', './d.js']);
  });

  it('skips dynamic imports, so lazy chunks are not counted', () => {
    const code = 'const m=()=>import("./fx.js");o(()=>import(`./fx.js`),["_astro/three.js"]);';
    expect(staticImports(code)).toEqual([]);
  });
});

describe('page scripts', () => {
  it('reads module script sources, modulepreload links and inline modules', () => {
    const html = [
      '<script type="module" src="/_astro/a.js"></script>',
      '<link rel="modulepreload" href="/_astro/b.js">',
      '<script type="module">import"/_astro/c.js";</script>',
      '<script type="application/ld+json">{}</script>',
    ].join('');
    expect(scriptUrls(html)).toEqual(['/_astro/a.js', '/_astro/b.js']);
    expect(inlineModules(html)).toEqual(['import"/_astro/c.js";']);
  });

  it('recognizes minified three.js', () => {
    expect(containsThree('window.__THREE__=REVISION')).toBe(true);
    expect(containsThree('console.warn("THREE.WebGLRenderer: Context Lost.")')).toBe(true);
    expect(containsThree('const renderer = null;')).toBe(false);
  });
});

describe('analyzeBuild', () => {
  let root: string;

  const write = (path: string, content: string): void => {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'initial-js-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('follows static imports but not the lazy FX chunk', () => {
    write('index.html', '<script type="module" src="/_astro/boot.js"></script>');
    write('_astro/boot.js', 'import{a}from"./shared.js";const l=()=>import("./fx.js");');
    write('_astro/shared.js', 'export const a=1;');
    write('_astro/fx.js', 'import"./three.js";');
    write('_astro/three.js', 'window.__THREE__="187";');

    const [report] = analyzeBuild(root);
    expect(report?.files).toEqual(['_astro/boot.js', '_astro/shared.js']);
    expect(report?.threeFiles).toEqual([]);
  });

  it('reports three.js reached through a static import', () => {
    write('index.html', '<script type="module" src="/_astro/page.js"></script>');
    write('_astro/page.js', 'import"./three.js";');
    write('_astro/three.js', 'window.__THREE__="187";');

    expect(analyzeBuild(root)[0]?.threeFiles).toEqual(['_astro/three.js']);
  });

  it('skips dev harness pages, which import three.js on purpose', () => {
    write('_dev/fx.html', '<script type="module" src="/_astro/three.js"></script>');
    write('_astro/three.js', 'window.__THREE__="187";');

    expect(analyzeBuild(root)).toEqual([]);
  });
});
