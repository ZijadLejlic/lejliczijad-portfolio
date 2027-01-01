import { describe, expect, it } from 'vitest';

import { contrastRatio, parseHex } from '@/lib/contrast';

import { guideHtml, PRINT_COLORS } from '../../../scripts/pdf/guide-html';
import {
  frontmatterValue,
  inline,
  parseGuide,
  renderBlocks,
} from '../../../scripts/pdf/guide-markdown';

// Invented text: the real guide is private and must not be quoted in this repo.
const SOURCE = `---
title: 'Sample guide'
status: approved
---

## Page 1 · Cover

# Sample guide

## Page 2 · First & last

Text.
`;

describe('inline', () => {
  it('escapes HTML before adding its own tags', () => {
    expect(inline('**<img onerror=x>** & *more*')).toBe(
      '<strong>&lt;img onerror=x&gt;</strong> &amp; <em>more</em>',
    );
  });

  it('links addresses without the full stop after them', () => {
    expect(inline('See example.com/a-b.')).toBe(
      'See <a href="https://example.com/a-b">example.com/a-b</a>.',
    );
    expect(inline('hi@example.com')).toBe('<a href="mailto:hi@example.com">hi@example.com</a>');
  });

  it('links page references, one by one in a list', () => {
    expect(inline('Page 7')).toBe('<a href="#page-7">Page&nbsp;7</a>');
    expect(inline('pages 2 and 10')).toBe(
      'pages <a href="#page-2">2</a> and <a href="#page-10">10</a>',
    );
  });

  it('keeps ranges on one line and curls quotes', () => {
    expect(inline('€10 – €2,000')).toBe('<span class="nowrap">€10 – €2,000</span>');
    expect(inline(`"It's"`)).toBe('“It’s”');
  });
});

describe('renderBlocks', () => {
  it('separates a subheading from the list under it', () => {
    expect(renderBlocks('**Why**\n- one\n- two')).toBe(
      '<h3>Why</h3>\n<ul><li>one</li><li>two</li></ul>',
    );
  });

  it('renders ordered lists, checklists and fill-in lines', () => {
    expect(renderBlocks('1. one')).toBe('<ol><li>one</li></ol>');
    expect(renderBlocks('- [ ] one')).toBe('<ul class="checklist"><li>one</li></ul>');
    expect(renderBlocks('____________')).toBe('<div class="fill"></div>');
  });

  it('marks row labels when the first header is empty', () => {
    const html = renderBlocks('| | A |\n|---|---|\n| Row | 1 |');
    expect(html).toContain('<th scope="col">A</th>');
    expect(html).toContain('<th scope="row">Row</th><td>1</td>');
  });

  it('refuses what it cannot render', () => {
    expect(() => renderBlocks('### Deep heading')).toThrow(/unsupported/);
    expect(() => renderBlocks('| A | B |\n|---|---|\n| 1 |')).toThrow(/uneven/);
  });
});

describe('parseGuide', () => {
  it('reads pages, also with Windows line endings', () => {
    const pages = parseGuide(SOURCE.replaceAll('\n', '\r\n'));
    expect(pages.map((page) => page.title)).toEqual(['Cover', 'First & last']);
    expect(pages[1]?.html).toBe('<p>Text.</p>');
  });

  it('refuses pages out of order and missing frontmatter', () => {
    expect(() => parseGuide(SOURCE.replace('Page 2', 'Page 3'))).toThrow(/out of order/);
    expect(frontmatterValue(SOURCE, 'title')).toBe('Sample guide');
    expect(() => frontmatterValue(SOURCE, 'author')).toThrow(/author/);
  });
});

describe('guideHtml', () => {
  const doc = {
    title: 'Sample guide',
    subtitle: 'Sub',
    author: 'Someone',
    pages: parseGuide(SOURCE),
    css: '',
    coverImage: 'data:image/avif;base64,AAAA',
  };

  it('puts the cover art and theme colors only where they belong', () => {
    const dark = guideHtml({ ...doc, theme: 'dark' });
    const print = guideHtml({ ...doc, theme: 'print' });
    expect(dark).toContain('cover__art');
    expect(dark).not.toContain(PRINT_COLORS['--color-accent']);
    expect(print).not.toContain('cover__art');
    expect(print).toContain(PRINT_COLORS['--color-accent']);
  });

  it.each(['--color-text', '--color-text-muted', '--color-text-subtle', '--color-accent'] as const)(
    'print %s reaches AA on white paper',
    (name) => {
      const ratio = contrastRatio(
        parseHex(PRINT_COLORS[name]),
        parseHex(PRINT_COLORS['--color-bg']),
      );
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    },
  );
});
