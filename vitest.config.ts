import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { getViteConfig } from 'astro/config';
import { defineProject } from 'vitest/config';

// satori's own location, to resolve its private dependency from there (pnpm keeps it nested).
const satoriUrl = import.meta.resolve('satori');

// API tests run with the same compatibility date as production. It is read from
// cloudflare.config.ts instead of loading that config, because its `entrypoint` is the Astro server
// entrypoint, which only builds through Astro's Vite plugins.
const COMPATIBILITY_DATE_PATTERN = /compatibilityDate: '(\d{4}-\d{2}-\d{2})'/;
const WORKERS_COMPATIBILITY_DATE = COMPATIBILITY_DATE_PATTERN.exec(
  readFileSync(new URL('./cloudflare.config.ts', import.meta.url), 'utf8'),
)?.[1];
if (!WORKERS_COMPATIBILITY_DATE) {
  throw new Error('vitest.config.ts: compatibilityDate not found in cloudflare.config.ts');
}

// Two projects (tech.md §16):
// - unit: plain Node, built on Astro's Vite config so `@/*` resolves the way it does in the app.
// - api:  runs inside workerd through the Cloudflare Vitest plugin. Astro's Vite plugins are not
//         loaded there, so the alias comes from tsconfig `paths` via Vite's native resolver.
export default getViteConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/unit/**/*.test.ts'],
          // Vitest stubs CSS to an empty string by default, even with `?raw`. Token tests
          // (tests/unit/styles) read the real source of src/styles, so let those through.
          css: { include: [/src\/styles\/.+\.css/] },
          // The OG renderer (P1.SEO.03) pulls in @shuding/opentype.js through satori. Vitest's
          // module runner loads its UMD `main` with a read-only `exports`, which throws; Node (the
          // build) is fine. Point the runner at the package's own ESM build instead.
          alias: [
            {
              find: /^@shuding\/opentype\.js$/,
              replacement: fileURLToPath(
                import.meta.resolve('@shuding/opentype.js/dist/opentype.module.js', satoriUrl),
              ),
            },
          ],
          server: { deps: { inline: ['satori'] } },
        },
      },
      defineProject({
        resolve: { tsconfigPaths: true },
        plugins: [
          cloudflareTest({
            miniflare: {
              compatibilityDate: WORKERS_COMPATIBILITY_DATE,
              // Same rate-limit bindings as cloudflare.config.ts, simulated locally (P1.CONT.08).
              ratelimits: {
                RL_FORMS: { namespace_id: '1001', simple: { limit: 5, period: 60 } },
                RL_CSP: { namespace_id: '1003', simple: { limit: 30, period: 60 } },
                RL_DOWNLOAD: { namespace_id: '1005', simple: { limit: 10, period: 60 } },
                RL_ESTIMATE: { namespace_id: '1007', simple: { limit: 10, period: 60 } },
              },
              kvNamespaces: ['RL_DAILY'],
              r2Buckets: ['GUIDES'],
            },
          }),
        ],
        test: {
          name: 'api',
          include: ['tests/api/**/*.test.ts'],
        },
      }),
    ],
  },
});
