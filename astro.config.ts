import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, envField } from 'astro/config';
import type { AstroIntegration } from 'astro';

import { contentReferences } from './scripts/checks/content-references.ts';
import { ogImages } from './scripts/og/generate.ts';
import { earlyHints } from './scripts/perf/early-hints.ts';
import { fxShaders } from './scripts/perf/fx-shaders.ts';
import { cspHashes } from './scripts/security/csp.ts';
import { site } from './src/data/site.ts';
import { DEFAULT_LOCALE, ENABLED_LOCALES } from './src/lib/i18n.ts';
import { DEV_PAGES, shouldServeDevPages } from './src/lib/dev-pages.ts';
import { isSitemapPage, serializeSitemapItem } from './src/lib/seo/sitemap.ts';
import { shikiClasses } from './src/lib/shiki-classes.ts';

// Commit shown by /api/health (tech.md §9.6). CI provides GITHUB_SHA; locally ask git.
function appVersion(): string {
  const sha = process.env.GITHUB_SHA;
  if (sha) return sha.slice(0, 12);
  try {
    return execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

// Deploy env for config-time decisions. CI sets it in the environment; locally it lives in .env,
// which Astro only loads for `astro:env`, not into process.env while this file runs.
function deployEnv(): string | undefined {
  const fromProcess = process.env.PUBLIC_DEPLOY_ENV;
  if (fromProcess) return fromProcess;
  if (!existsSync('.env')) return undefined;
  return parseEnv(readFileSync('.env', 'utf8')).PUBLIC_DEPLOY_ENV;
}

// Routes for dev-only pages (/_dev/ui). Never part of a production build (src/lib/dev-pages.ts).
const devPages: AstroIntegration = {
  name: 'lejliczijad:dev-pages',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (!shouldServeDevPages(command, deployEnv())) return;
      for (const page of DEV_PAGES) injectRoute({ ...page, prerender: true });
    },
  },
};

// Rendering baseline from tech.md §4. Worker settings live in cloudflare.config.ts (P1.ENV.13).
export default defineConfig({
  site: site.url,
  trailingSlash: 'never',
  // Only EN is published; DE and BS are added in src/lib/i18n.ts (P1.SEO.07). The default locale has
  // no URL prefix.
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    locales: [...ENABLED_LOCALES],
    routing: { prefixDefaultLocale: false },
  },
  output: 'static',
  // Code in posts (P2.BLOG.02): Shiki highlights at build time. `css-variables` has no colors of
  // its own, so prose.css maps every token class to the design tokens (tech.md §2). shikiClasses()
  // turns its style attributes into those classes.
  markdown: { shikiConfig: { theme: 'css-variables', transformers: [shikiClasses()] } },
  // MDX for content collections (tech.md §2, §5): case studies, posts, services, lab.
  // contentReferences() fails the build on a reference to a missing entry (P1.CNT.05).
  // sitemap(): indexable pages only, lastmod from git (P1.SEO.01); robots.txt links it (P1.SEO.02).
  // ogImages(): renders the 1200×630 PNG each built page's og:image points at (P1.SEO.03).
  // cspHashes(): hashes inline scripts and styles of the built pages and writes the page CSP into
  // the built _headers (P3.SEC.02, tech.md §13.3).
  // earlyHints(): adds the Link header for the preloaded fonts to the same file (P3.PERF.05).
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => isSitemapPage(page),
      serialize: (item) => serializeSitemapItem(item),
    }),
    contentReferences(),
    ogImages(),
    devPages,
    cspHashes(),
    earlyHints(),
  ],
  adapter: cloudflare({
    // Images are optimized once at build with Sharp (tech.md §2: astro:assets, AVIF + WebP);
    // the Worker never transforms images, so no Cloudflare Images binding is needed.
    imageService: 'compile',
  }),
  // No sessions (tech.md §1: no database, no sessions). Without this the adapter adds and
  // auto-provisions a SESSION KV namespace on deploy.
  session: false,
  build: {
    format: 'file',
    // All CSS ships as files, so style-src needs no hashes. Inlined small stylesheets differ per
    // page, and their union of hashes would outgrow the 2,000-character `_headers` line (P3.SEC.02).
    inlineStylesheets: 'never',
  },
  vite: {
    plugins: [fxShaders],
    define: { __APP_VERSION__: JSON.stringify(appVersion()) },
    build: {
      // No source maps in production (tech.md §13.1). Without this the Cloudflare plugin writes them
      // for the Worker, because observability is on, and `cf deploy` uploads them.
      sourcemap: false,
      // Component scripts always ship as files (P3.SEC.02). For an inline module script the
      // ClientRouter appends `<script type="module" src="data:…">`, which CSP blocks without
      // allowing data: scripts. Other assets keep the default 4 KB limit (`undefined`).
      assetsInlineLimit: (file: string) => (file.endsWith('.js') ? false : undefined),
    },
  },
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
  },
  // Env contract from tech.md §9.7. Public vars are validated when `astro:env/client` is first
  // imported during dev/build (src/lib/deploy-env.ts), so a missing required var fails the build.
  // Secrets are declared here for reference only. API routes read them from the Worker env with
  // envString() (src/server/env.ts), because importing `astro:env/server` throws when any one of
  // them is missing. They are never inlined into the bundle.
  env: {
    schema: {
      PUBLIC_SITE_URL: envField.string({ context: 'client', access: 'public', url: true }),
      PUBLIC_DEPLOY_ENV: envField.enum({
        context: 'client',
        access: 'public',
        values: ['production', 'preview', 'development'],
      }),
      // Required since the contact form renders Turnstile (P1.CONT.04). ContactForm also rejects a
      // testing key in production builds.
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({ context: 'client', access: 'public' }),
      // Only production builds load the tracker; they fail without a valid ID (src/lib/umami.ts,
      // P1.ANL.02). Optional here so dev and preview builds need nothing.
      PUBLIC_UMAMI_WEBSITE_ID: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),

      TURNSTILE_SECRET: envField.string({ context: 'server', access: 'secret' }),
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret' }),
      // tech.md §9.7 asks for 32+ random bytes; base64 of 32 bytes is 44 chars.
      LEAD_TOKEN_SECRET: envField.string({ context: 'server', access: 'secret', min: 44 }),
      IP_HASH_SALT: envField.string({ context: 'server', access: 'secret', min: 32 }),
      // The calculator's price list as JSON (ADR-025).
      ESTIMATE_PRICING: envField.string({ context: 'server', access: 'secret' }),
      // Not secret, but tech.md §9.7 makes them Worker vars read at runtime, and only the
      // `secret` access level is read from the runtime env instead of being inlined at build.
      CONTACT_TO: envField.string({ context: 'server', access: 'secret' }),
      MAIL_FROM: envField.string({ context: 'server', access: 'secret' }),
    },
  },
});
