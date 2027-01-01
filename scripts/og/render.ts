// OG card renderer (P1.SEO.03, tech.md §12.1): builds the card as a satori element tree, turns it
// into SVG with the site fonts and rasterizes it with resvg into a 1200×630 PNG. Build-time only
// (Node): satori and resvg never reach the browser or the Worker.
//
// Fonts: satori reads TTF, OTF and WOFF but not WOFF2, so it uses the original TTF files from the
// same Fontshare ZIPs as the web fonts (scripts/fonts/fetch.ts). The ITF FFL allows images made
// with the fonts (§01); the files are used unchanged (ADR-013).

import { readFileSync } from 'node:fs';

import { Resvg } from '@resvg/resvg-js';
import satori, { type Font } from 'satori';

import { site } from '../../src/data/site.ts';
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  ogEyebrow,
  ogHeadline,
  type OgTemplate,
} from '../../src/lib/seo/og.ts';

export interface OgCard {
  template: OgTemplate;
  title: string;
  description?: string;
  /** Root-relative page path; its locale picks the language of the label. */
  page?: string;
}

/** Colours from src/styles/tokens.css (a unit test keeps them equal). */
export const OG_COLORS = {
  bg: '#050507',
  text: '#F4F4F6',
  textMuted: '#A1A1AA',
  accent: '#4D7CFF',
} as const;

const FONT_DIR = new URL('../../src/assets/fonts/', import.meta.url);

/** TTF files fetched by `pnpm install` (scripts/fonts/fetch.ts). */
export const OG_FONT_FILES = [
  { file: 'ClashDisplay-Semibold.ttf', name: 'Clash Display', weight: 600 },
  { file: 'Satoshi-Regular.ttf', name: 'Satoshi', weight: 400 },
  { file: 'Satoshi-Medium.ttf', name: 'Satoshi', weight: 500 },
] as const;

export function loadOgFonts(dir: URL = FONT_DIR): Font[] {
  return OG_FONT_FILES.map(({ file, name, weight }) => {
    let data: Buffer;
    try {
      data = readFileSync(new URL(file, dir));
    } catch {
      throw new Error(`OG images: ${file} is missing. Run \`pnpm fonts\` to fetch it.`);
    }
    return { name, data, weight, style: 'normal' };
  });
}

// Satori takes React-like element objects; this keeps the tree readable without JSX.
interface Node {
  type: string;
  props: Record<string, unknown> & { children?: Child | Child[] };
}
type Child = Node | string;

/** A flex `div` (satori lays out every element with flexbox and needs it explicit). */
function box(style: Record<string, unknown>, children?: Child | Child[]): Node {
  return {
    type: 'div',
    props: {
      style: { display: 'flex', ...style },
      ...(children === undefined ? {} : { children }),
    },
  };
}

/** Deterministic PRNG, so the same page always gets byte-identical dots. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VORTEX = { width: 900, height: 900, dots: 1400, accentRatio: 0.03, seed: 7 } as const;

/**
 * A still of the vortex disk (prd.md §6.1): dots on a tilted ring, denser near the ring and fading
 * outwards, about 3 % in the accent colour. Drawn as SVG so satori embeds it as an image.
 */
export function vortexSvg(): string {
  const random = mulberry32(VORTEX.seed);
  const cx = VORTEX.width / 2;
  const cy = VORTEX.height / 2;
  const circles: string[] = [];
  for (let i = 0; i < VORTEX.dots; i += 1) {
    const angle = random() * Math.PI * 2;
    // Gaussian-ish spread around the ring radius.
    const spread = (random() + random() + random() - 1.5) * 0.42;
    const radius = 0.62 + spread;
    if (radius <= 0.08) continue;
    const x = cx + Math.cos(angle) * radius * 420;
    const y = cy + Math.sin(angle) * radius * 150 + Math.cos(angle) * radius * 60;
    const fade = Math.max(0, 1 - Math.abs(spread) * 1.6);
    const opacity = (0.15 + 0.75 * fade * random()).toFixed(2);
    const r = (0.8 + random() * 1.8).toFixed(2);
    const fill = random() < VORTEX.accentRatio ? OG_COLORS.accent : OG_COLORS.text;
    circles.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" fill-opacity="${opacity}"/>`,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${VORTEX.width}" height="${VORTEX.height}" viewBox="0 0 ${VORTEX.width} ${VORTEX.height}"><g transform="rotate(-18 ${cx} ${cy})">${circles.join('')}</g></svg>`;
}

const LONG_HEADLINE = 34;

export function ogElement(card: OgCard): Node {
  const headline = ogHeadline(card.title, card.template);
  const label = {
    fontFamily: 'Satoshi',
    fontWeight: 500,
    fontSize: 22,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: OG_COLORS.textMuted,
  };
  const domain = new URL(site.url).host;
  const vortex = `data:image/svg+xml;base64,${Buffer.from(vortexSvg()).toString('base64')}`;
  const gridLines = [1, 2, 3].map((n) =>
    box({
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: (OG_IMAGE_WIDTH / 4) * n,
      width: 1,
      backgroundColor: 'rgba(255, 255, 255, 0.06)',
    }),
  );

  return box(
    {
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      boxSizing: 'border-box',
      padding: '56px 72px',
      backgroundColor: OG_COLORS.bg,
      backgroundImage:
        'radial-gradient(circle at 82% 46%, rgba(77, 124, 255, 0.22), rgba(5, 5, 7, 0) 55%)',
      color: OG_COLORS.text,
      fontFamily: 'Satoshi',
    },
    [
      ...gridLines,
      {
        type: 'img',
        props: {
          src: vortex,
          width: VORTEX.width,
          height: VORTEX.height,
          style: { position: 'absolute', top: -135, left: 560 },
        },
      },
      box({ display: 'flex', justifyContent: 'space-between', width: '100%' }, [
        box(label, card.template === 'home' ? '' : site.name),
        box(label, domain),
      ]),
      box({ display: 'flex', flexDirection: 'column', maxWidth: 820 }, [
        box(
          { ...label, color: OG_COLORS.accent, marginBottom: 20 },
          ogEyebrow(card.template, card.page),
        ),
        box(
          {
            fontFamily: 'Clash Display',
            fontWeight: 600,
            fontSize: headline.length > LONG_HEADLINE ? 64 : 84,
            lineHeight: 1,
            letterSpacing: '-0.025em',
            // satori clamps lines only on block boxes.
            display: 'block',
            lineClamp: 3,
          },
          headline,
        ),
        ...(card.description
          ? [
              box(
                {
                  marginTop: 28,
                  fontSize: 28,
                  lineHeight: 1.4,
                  color: OG_COLORS.textMuted,
                  display: 'block',
                  lineClamp: 2,
                },
                card.description,
              ),
            ]
          : []),
      ]),
    ],
  );
}

export async function renderOgPng(card: OgCard, fonts: Font[]): Promise<Uint8Array> {
  const svg = await satori(ogElement(card) as Parameters<typeof satori>[0], {
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    fonts,
  });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG_IMAGE_WIDTH } }).render().asPng();
  return new Uint8Array(png);
}
