import { describe, expect, it } from 'vitest';

import { shikiClasses } from '@/lib/shiki-classes';

const span = (style: string) => ({
  type: 'element',
  tagName: 'span',
  properties: { style } as Record<string, unknown>,
  children: [] as unknown[],
});

describe('shikiClasses', () => {
  it('replaces the style attributes of a highlighted block with classes', () => {
    const keyword = span('color:var(--astro-code-token-keyword);font-style:italic');
    const plain = span('color:var(--astro-code-foreground)');
    const sign = span('user-select: none;');
    const pre = {
      type: 'element',
      tagName: 'pre',
      properties: {
        class: 'astro-code css-variables',
        style:
          'background-color:var(--astro-code-background);color:var(--astro-code-foreground); overflow-x: auto;',
      } as Record<string, unknown>,
      children: [{ type: 'element', tagName: 'code', children: [keyword, plain, sign] }],
    };

    shikiClasses().pre(pre);

    expect(pre.properties).toStrictEqual({ class: 'astro-code css-variables' });
    expect(keyword.properties).toStrictEqual({
      class: 'astro-code-token-keyword astro-code-italic',
    });
    expect(plain.properties).toStrictEqual({});
    expect(sign.properties).toStrictEqual({ class: 'astro-code-noselect' });
  });

  it('fails on a declaration it has no class for', () => {
    expect(() => shikiClasses().pre(span('color:#ff0000'))).toThrow(/color:#ff0000/);
  });
});
