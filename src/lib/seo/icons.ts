// Favicon links, theme colour and web app manifest (P1.SEO.04, tech.md §12.3). Pure: Icons.astro
// and src/pages/site.webmanifest.ts only render what is built here. The image files are written
// by `pnpm favicons` (scripts/favicon/generate.ts) into public/ and committed.

import { site } from '@/data/site';

/** `--color-bg` from tokens.css (a unit test keeps them equal): browser UI matches the page. */
export const THEME_COLOR = '#050507';

export interface IconLink {
  rel: 'icon' | 'apple-touch-icon';
  href: string;
  type?: string;
  sizes?: string;
}

/**
 * `<link>` tags for every page, noindex ones included. The SVG is the tab icon where supported; the
 * 32 px PNG and /favicon.ico (which browsers also request on their own) cover the rest.
 */
export const ICON_LINKS: readonly IconLink[] = [
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
  { rel: 'icon', href: '/favicon-32.png', type: 'image/png', sizes: '32x32' },
  { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
  { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
];

export const MANIFEST_PATH = '/site.webmanifest';

export interface WebManifest {
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  background_color: string;
  theme_color: string;
  icons: Array<{ src: string; sizes: string; type: string; purpose: 'any' | 'maskable' }>;
}

export function buildManifest(): WebManifest {
  return {
    name: `${site.name} — ${site.jobTitle}`,
    short_name: site.name,
    description: `Portfolio of ${site.name}, ${site.jobTitle.toLowerCase()}.`,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
