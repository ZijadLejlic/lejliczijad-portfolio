// Cloudflare Worker "lejliczijad" (tech.md §1, §4, §17; ADR-002: Workers + Static Assets, ADR-026).
// Every page is prerendered and served as a static asset; the Worker only runs for /api/* and /media/*.
// `astro build` reads this file and writes the deployable output to .cloudflare/output/v1, which
// `cf deploy --prebuilt` uploads. Bindings for later tasks are added with those tasks.
//
// Zijad sets secrets on Cloudflare and `cf deploy` keeps them (see LOCAL_SECRETS below).
import { existsSync } from 'node:fs';

import { bindings, defineConfig } from 'cf/config';

/**
 * The Worker only gets the values in .dev.vars that are declared here. They are declared only when
 * that file exists (never in CI), because a deploy fails when a declared secret is missing on
 * Cloudflare, while the routes handle a missing one themselves (src/server/env.ts).
 */
const LOCAL_SECRETS = [
  'TURNSTILE_SECRET',
  'RESEND_API_KEY',
  'LEAD_TOKEN_SECRET',
  'IP_HASH_SALT',
  'ESTIMATE_PRICING',
] as const;

const localSecrets = existsSync('.dev.vars')
  ? Object.fromEntries(LOCAL_SECRETS.map((name) => [name, bindings.secret()]))
  : {};

/**
 * Private R2 bucket with the guide PDF (tech.md §9.5), created by Zijad. Production only: the binding
 * is what lets /api/lead send email, so a preview has none and answers 503.
 */
const GUIDES_BUCKET = 'lejliczijad-guides';

/** Resources that count requests. A PR preview must never share them with production. */
interface IsolatedResources {
  /** KV namespace of the daily form limit, created by Zijad. The id is not a secret. */
  rlDailyId: string;
  /** Account-unique numbers we choose; no resource has to be created for them. */
  rlFormsNamespace: string;
  rlCspNamespace: string;
  rlDownloadNamespace: string;
  rlEstimateNamespace: string;
}

const PRODUCTION: IsolatedResources = {
  rlDailyId: 'a001a09baf75425499ce3e40f4951371',
  rlFormsNamespace: '1001',
  rlCspNamespace: '1003',
  rlDownloadNamespace: '1005',
  rlEstimateNamespace: '1007',
};

const PREVIEW: IsolatedResources = {
  rlDailyId: '95122eb10a054ddb9b51d07f02dc493f',
  rlFormsNamespace: '1002',
  rlCspNamespace: '1004',
  rlDownloadNamespace: '1006',
  rlEstimateNamespace: '1008',
};

// `isPreview` is true only in a build with CLOUDFLARE_PREVIEW_BUILD=true (deploy.yml, ADR-016).
// `cf deploy` refuses a preview build, and `cf previews deploy` refuses any other build.
export default defineConfig(({ isPreview }) => {
  const resources = isPreview ? PREVIEW : PRODUCTION;
  return {
    worker: {
      name: 'lejliczijad',
      entrypoint: '@astrojs/cloudflare/entrypoints/server',
      // Pinned so runtime behavior only changes on purpose. vitest.config.ts reads the same value
      // for the api test project, so it must not be newer than the workerd bundled with
      // @cloudflare/vitest-plugin.
      compatibilityDate: '2026-11-17',
      assets: {
        // Pages are built as /about.html (build.format: 'file'); serve them at /about and 307
        // /about/ to /about. public/_redirects upgrades that 307 to a permanent 301 (P1.SEO.06).
        htmlHandling: 'drop-trailing-slash',
        notFoundHandling: '404-page',
        // Static assets never invoke the Worker, so they cost nothing and cannot hit its limits.
        // /media/* is the one exception: videos need byte ranges, which assets do not have (ADR-029).
        runWorkerFirst: ['/api/*', '/media/*'],
      },
      env: {
        ...localSecrets,
        ASSETS: bindings.assets(),
        ...(isPreview ? {} : { GUIDES: bindings.r2({ name: GUIDES_BUCKET }) }),
        // Plain runtime vars (tech.md §9.7).
        CONTACT_TO: bindings.text('support@lejliczijad.com'),
        MAIL_FROM: bindings.text('Zijad Lejlić <support@lejliczijad.com>'),
        // Daily form limit (tech.md §9.1 step 8, P1.CONT.14): 20 requests per IP per UTC day.
        RL_DAILY: bindings.kv({ id: resources.rlDailyId }),
        // Form rate limit (tech.md §9.1 step 8, P1.CONT.08): 5 requests / 60 s per key.
        // src/server/ratelimit.ts MINUTE_PERIOD_S must match `period`.
        RL_FORMS: bindings.rateLimit({
          namespace: resources.rlFormsNamespace,
          simple: { limit: 5, period: 60 },
        }),
        // CSP reports for /api/csp-report (tech.md §9.6, P3.SEC.03): 30 / 60 s per key.
        RL_CSP: bindings.rateLimit({
          namespace: resources.rlCspNamespace,
          simple: { limit: 30, period: 60 },
        }),
        // /api/guide/download (tech.md §9.5, P2.LEAD.05): 10 requests / 60 s per key.
        RL_DOWNLOAD: bindings.rateLimit({
          namespace: resources.rlDownloadNamespace,
          simple: { limit: 10, period: 60 },
        }),
        // /api/estimate (tech.md §9.3, P2.EST.09): 10 requests / 60 s per key.
        RL_ESTIMATE: bindings.rateLimit({
          namespace: resources.rlEstimateNamespace,
          simple: { limit: 10, period: 60 },
        }),
      },
      // Workers Logs with 100 % sampling; only /api/* and /media/* run in the Worker (tech.md §19).
      observability: {
        enabled: true,
        headSamplingRate: 1,
        // Invocation logs hold the request URL, and a guide link carries its token there
        // (P2.LEAD.05).
        redactQueryString: true,
      },
      // Production answers only on lejliczijad.com, a custom domain set in the Cloudflare dashboard
      // (P1.LAUNCH.01). A second public address on workers.dev would skip the zone's WAF and rate
      // limit rules (P1.QA.10). `previewUrls` keeps the workers.dev hosts of PR previews, and with
      // them the unlisted per-version URLs.
      workersDev: false,
      previewUrls: true,
    },
  };
});
