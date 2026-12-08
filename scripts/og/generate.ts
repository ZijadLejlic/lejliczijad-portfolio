// OG image generation (P1.SEO.03, tech.md §12.1): an Astro integration that runs after the build,
// reads every built HTML page and renders the PNG its og:image points at. The HTML is the single
// source of truth: a page gets an image exactly when SEO.astro gave it one under /og/, and the card
// shows the same title and description the page sends to social networks. A page with its own
// og:image elsewhere (none yet) is left alone; noindex pages have no og:image at all.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { AstroIntegration } from 'astro';

import { OG_IMAGE_DIR, ogTemplate } from '../../src/lib/seo/og.ts';
import { loadOgFonts, renderOgPng, type OgCard } from './render.ts';

export interface OgRequest extends OgCard {
  /** Root-relative image path, e.g. `/og/contact.png`. */
  image: string;
  /** Root-relative page path, from og:url. */
  page: string;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

/** Undo Astro's attribute escaping (`&amp;`, `&#39;`, `&#x27;` …). */
export function decodeEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const point =
        code[1] === 'x' || code[1] === 'X'
          ? Number.parseInt(code.slice(2), 16)
          : Number.parseInt(code.slice(1), 10);
      return Number.isFinite(point) ? String.fromCodePoint(point) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function metaProperty(html: string, property: string): string | undefined {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const prop = /\bproperty="([^"]*)"/i.exec(tag)?.[1];
    if (prop !== property) continue;
    const content = /\bcontent="([^"]*)"/i.exec(tag)?.[1];
    return content === undefined ? undefined : decodeEntities(content);
  }
  return undefined;
}

/**
 * What a built page asks for: null when it has no og:image under /og/ on its own site. Throws when
 * the page has such an image but no og:title or og:url, since the card could not be drawn.
 */
export function readOgRequest(html: string, siteUrl: string): OgRequest | null {
  const imageUrl = metaProperty(html, 'og:image');
  if (!imageUrl) return null;
  const origin = new URL(siteUrl).origin;
  const image = new URL(imageUrl, origin);
  if (image.origin !== origin || !image.pathname.startsWith(`${OG_IMAGE_DIR}/`)) return null;

  const title = metaProperty(html, 'og:title');
  const url = metaProperty(html, 'og:url');
  if (!title || !url) throw new Error(`OG images: ${image.pathname} needs og:title and og:url.`);

  const page = new URL(url, origin).pathname;
  const description = metaProperty(html, 'og:description');
  return {
    image: image.pathname,
    page,
    template: ogTemplate(page),
    title,
    ...(description ? { description } : {}),
  };
}

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => join(entry.parentPath, entry.name));
}

/** Absolute output file for an image path; refuses anything outside `<out>/og/`. */
export function outputFile(outDir: string, image: string): string {
  const root = resolve(outDir, `.${OG_IMAGE_DIR}`);
  const file = resolve(outDir, `.${image}`);
  if (!file.startsWith(root + sep))
    throw new Error(`OG images: ${image} is outside ${OG_IMAGE_DIR}.`);
  return file;
}

export async function generateOgImages(outDir: string, siteUrl: string): Promise<OgRequest[]> {
  const requests = new Map<string, OgRequest>();
  for (const file of htmlFiles(outDir)) {
    const request = readOgRequest(readFileSync(file, 'utf8'), siteUrl);
    if (!request) continue;
    const other = requests.get(request.image);
    if (other && other.page !== request.page) {
      throw new Error(
        `OG images: ${other.page} and ${request.page} both use ${request.image} (${relative(outDir, file)}).`,
      );
    }
    requests.set(request.image, request);
  }
  if (requests.size === 0) return [];

  const fonts = loadOgFonts();
  for (const request of requests.values()) {
    const file = outputFile(outDir, request.image);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, await renderOgPng(request, fonts));
  }
  return [...requests.values()];
}

export function ogImages(): AstroIntegration {
  let siteUrl = '';
  return {
    name: 'lejliczijad:og-images',
    hooks: {
      'astro:config:done': ({ config }) => {
        if (!config.site) throw new Error('OG images need `site` in astro.config.ts.');
        siteUrl = config.site;
      },
      'astro:build:done': async ({ dir, logger }) => {
        const started = performance.now();
        const done = await generateOgImages(fileURLToPath(dir), siteUrl);
        logger.info(`${done.length} OG image(s) in ${Math.round(performance.now() - started)} ms.`);
      },
    },
  };
}
