// The HTML document behind the guide PDF (P2.LEAD.02): brand tokens + guide.css + one A4 section
// per page. Everything is inlined, so Chromium renders it offline.

import { escapeHtml } from '../../src/server/email/escape.ts';
import { markSvg } from '../favicon/mark.ts';
import { type GuidePage, inline } from './guide-markdown.ts';

export type GuideTheme = 'dark' | 'print';

/**
 * The print version saves ink: white paper, and an accent darker than the site's, because #4d7cff
 * is only 3.7:1 on white. The dark version uses src/styles/tokens.css as it is.
 */
export const PRINT_COLORS = {
  '--color-bg': '#ffffff',
  '--color-surface-1': '#f4f4f6',
  '--color-surface-2': '#e9e9ee',
  '--color-border': '#d4d4db',
  '--color-border-strong': '#8a8a94',
  '--color-text': '#050507',
  '--color-text-muted': '#4a4a55',
  '--color-text-subtle': '#5f5f6a',
  '--color-accent': '#2b52d0',
} as const;

export interface GuideDocument {
  title: string;
  subtitle: string;
  author: string;
  pages: GuidePage[];
  theme: GuideTheme;
  /** File contents of tokens.css, the @font-face rules and guide.css, in that order. */
  css: string;
  /** Data URL of the cover art; the print cover goes without it. */
  coverImage: string;
}

function themeCss(theme: GuideTheme): string {
  if (theme === 'dark') return '';
  const colors = Object.entries(PRINT_COLORS).map(([name, value]) => `${name}: ${value};`);
  return `:root { color-scheme: light; ${colors.join(' ')} }`;
}

function cover(doc: GuideDocument): string {
  const art = doc.theme === 'dark' ? `<img class="cover__art" src="${doc.coverImage}" alt="">` : '';
  return `<section class="page cover" id="page-1">
${art}
<p class="cover__brand">${markSvg('tile')}<span>${inline('lejliczijad.com')}</span></p>
<div class="page__body cover__body">
<h1>${escapeHtml(doc.title)}</h1>
<p class="cover__subtitle">${escapeHtml(doc.subtitle)}</p>
</div>
<p class="cover__author"><strong>${escapeHtml(doc.author)}</strong><br>Full-stack developer</p>
</section>`;
}

function contentPage(page: GuidePage): string {
  const number = String(page.number);
  return `<section class="page" id="page-${number}">
<div class="page__body">
<h2>${escapeHtml(page.title)}</h2>
${page.html}
</div>
<footer class="page__footer"><span>${inline('lejliczijad.com')}</span><span>${number.padStart(2, '0')}</span></footer>
</section>`;
}

export function guideHtml(doc: GuideDocument): string {
  const [, ...content] = doc.pages;
  return `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<title>${escapeHtml(doc.title)}</title>
<meta name="author" content="${escapeHtml(doc.author)}">
<style>${doc.css}
${themeCss(doc.theme)}</style>
</head>
<body>
${[cover(doc), ...content.map(contentPage)].join('\n')}
</body>
</html>`;
}
