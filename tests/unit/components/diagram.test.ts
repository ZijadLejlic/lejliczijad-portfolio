import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARCH_CLASSES, checkDiagramSvg } from '@/components/case-study/diagram';

const TEMPLATE = readFileSync('src/components/case-study/architecture-template.svg', 'utf8');

const withRoot = (inner: string, root = 'viewBox="0 0 100 50" role="img" aria-labelledby="t d"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${root}><title id="t">Title</title><desc id="d">${'A long enough description of the flow. '.repeat(2)}</desc>${inner}</svg>`;
const ok = withRoot('<text class="arch-label">A</text>');

describe('checkDiagramSvg', () => {
  it('accepts the template', () => {
    expect(checkDiagramSvg(TEMPLATE)).toEqual([]);
  });

  it('accepts a minimal diagram', () => {
    expect(checkDiagramSvg(ok)).toEqual([]);
  });

  it.each([
    ['fixed size', ok.replace('viewBox', 'width="100" viewBox'), 'width or height'],
    ['missing role', ok.replace(' role="img"', ''), 'role="img"'],
    ['missing viewBox', ok.replace('viewBox="0 0 100 50"', ''), 'viewBox'],
    ['one label id', ok.replace('t d', 't'), 'aria-labelledby'],
    ['wrong title id', ok.replace('id="t"', 'id="x"'), '<title>'],
    [
      'short desc',
      withRoot('<text class="arch-label">A</text>').replace(
        /<desc id="d">.*<\/desc>/,
        '<desc id="d">Short</desc>',
      ),
      '<desc>',
    ],
    [
      'hardcoded fill',
      withRoot('<rect class="arch-node" fill="#fff"/><text class="arch-label">A</text>'),
      'fill',
    ],
    [
      'inline style',
      withRoot('<rect style="stroke:red"/><text class="arch-label">A</text>'),
      'style',
    ],
    ['font size', withRoot('<text class="arch-label" font-size="9">A</text>'), 'font-size'],
    ['script', withRoot('<script>1</script><text class="arch-label">A</text>'), '<script>'],
    ['link', withRoot('<a href="/x"><text class="arch-label">A</text></a>'), '<a>'],
    ['event handler', withRoot('<text class="arch-label" onclick="x()">A</text>'), 'Event handler'],
    [
      'use element',
      withRoot(
        '<text class="arch-label">A</text><path d="M0 0" marker-end="url(#m)"/><marker id="m"/>',
      ).replace('<marker', '<use'),
      'not allowed',
    ],
    ['duplicate id', withRoot('<g id="g"/><g id="g"/><text class="arch-label">A</text>'), 'twice'],
    [
      'missing marker',
      withRoot('<path marker-end="url(#nope)"/><text class="arch-label">A</text>'),
      'missing id',
    ],
    ['unknown class', withRoot('<text class="arch-label big">A</text>'), 'Unknown class "big"'],
    ['no label', withRoot('<rect class="arch-node"/>'), 'arch-label'],
  ])('rejects %s', (_name, svg, message) => {
    expect(checkDiagramSvg(svg).join('\n')).toContain(message);
  });
});

describe('diagram files in the repo', () => {
  const svgs = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? svgs(join(dir, entry.name))
        : entry.name.endsWith('.svg')
          ? [join(dir, entry.name)]
          : [],
    );
  const files = ['src/content/projects', 'src/content/lab'].flatMap((dir) => {
    try {
      return svgs(dir);
    } catch {
      return [];
    }
  });

  it.each(files)('%s follows the diagram rules', (file) => {
    expect(checkDiagramSvg(readFileSync(file, 'utf8'))).toEqual([]);
  });

  it('uses every class of the vocabulary somewhere in the template', () => {
    for (const name of ARCH_CLASSES) expect(TEMPLATE).toContain(name);
  });
});
