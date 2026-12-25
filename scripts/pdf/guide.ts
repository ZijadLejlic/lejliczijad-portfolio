// Guide PDF (P2.LEAD.02): "How Much Does a Custom Web App Cost in 2027?", dark and print versions.
//
//   pnpm pdf:guide
//
// The PDF is only for people who leave their email, and this repo is public. So the text is read
// from the private intake repo (content/intake, gitignored) and the PDFs go to .output/guide (also
// gitignored), never to public/ or dist/. It is not a build step for the same reason; the files are
// uploaded to the private R2 bucket (P2.LEAD.05). check:dist-leaks fails if one gets into a build.
//
// Exit codes: 0 = both PDFs written, 1 = bad source or a page that does not fit, 2 = no source.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { type Browser, chromium } from '@playwright/test';

import { guideHtml, type GuideTheme } from './guide-html.ts';
import { frontmatterValue, parseGuide } from './guide-markdown.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = resolve(ROOT, 'content/intake/guide/web-app-cost-2027.md');
const OUT_DIR = resolve(ROOT, '.output/guide');
const COVER_ART = resolve(ROOT, 'src/assets/fx/vortex-poster-portrait.avif');
const FILES: Record<GuideTheme, string> = {
  dark: 'web-app-cost-guide-2027.pdf',
  print: 'web-app-cost-guide-2027-print.pdf',
};
const FONTS = [
  { family: 'Clash Display', weight: 600, file: 'ClashDisplay-Semibold.woff2' },
  { family: 'Satoshi', weight: 400, file: 'Satoshi-Regular.woff2' },
  { family: 'Satoshi', weight: 500, file: 'Satoshi-Medium.woff2' },
  { family: 'JetBrains Mono', weight: 500, file: 'JetBrainsMono-Medium.latin-ext.woff2' },
];

const text = (path: string): string => readFileSync(resolve(ROOT, path), 'utf8');
const dataUrl = (path: string, type: string): string =>
  `data:${type};base64,${readFileSync(resolve(ROOT, path)).toString('base64')}`;

function fontFaces(): string {
  return FONTS.map(
    ({ family, weight, file }) =>
      `@font-face { font-family: '${family}'; font-weight: ${weight}; src: url('${dataUrl(`src/assets/fonts/${file}`, 'font/woff2')}') format('woff2'); }`,
  ).join('\n');
}

async function writePdf(browser: Browser, html: string, file: string): Promise<string[]> {
  const page = await browser.newPage({ offline: true });
  await page.emulateMedia({ media: 'print' });
  await page.setContent(html, { waitUntil: 'load' });
  const problems = await page.evaluate(async () => {
    const found: string[] = [];
    const faces = await Promise.all([...document.fonts].map((face) => face.load()));
    for (const face of faces) {
      if (face.status !== 'loaded') found.push(`font not loaded: ${face.family}`);
    }
    await Promise.all([...document.images].map((image) => image.decode()));
    for (const section of document.querySelectorAll('.page')) {
      const body = section.querySelector('.page__body');
      if (!body) continue;
      const over = body.scrollHeight - body.clientHeight;
      if (over > 0) found.push(`${section.id} is ${over} px too tall`);
      if (body.scrollWidth > body.clientWidth) found.push(`${section.id} is too wide`);
    }
    return found;
  });
  if (problems.length === 0) {
    const pdf = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
      outline: true,
    });
    writeFileSync(file, pdf);
  }
  await page.close();
  return problems;
}

async function main(): Promise<number> {
  if (!existsSync(SOURCE)) {
    console.error(`No guide text at ${relative(ROOT, SOURCE)}. Clone lejliczijad-private there.`);
    return 2;
  }
  const source = readFileSync(SOURCE, 'utf8').replace(/\r\n/g, '\n');
  if (!frontmatterValue(source, 'status').startsWith('approved')) {
    console.error('The guide text is not approved yet (frontmatter "status").');
    return 1;
  }
  const shared = {
    title: frontmatterValue(source, 'title'),
    subtitle: frontmatterValue(source, 'subtitle'),
    author: frontmatterValue(source, 'author'),
    pages: parseGuide(source),
    css: [text('src/styles/tokens.css'), fontFaces(), text('scripts/pdf/guide.css')].join('\n'),
    coverImage: dataUrl(relative(ROOT, COVER_ART), 'image/avif'),
  };

  // A failed run must not leave the previous PDFs behind as if they were current.
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  let failed = false;
  try {
    for (const theme of ['dark', 'print'] as const) {
      const file = resolve(OUT_DIR, FILES[theme]);
      const problems = await writePdf(browser, guideHtml({ ...shared, theme }), file);
      for (const problem of problems) console.error(`${theme}: ${problem}`);
      if (problems.length > 0) failed = true;
      else console.warn(`${theme}: ${relative(ROOT, file)} (${shared.pages.length} pages)`);
    }
  } finally {
    await browser.close();
  }
  return failed ? 1 : 0;
}

process.exitCode = await main();
