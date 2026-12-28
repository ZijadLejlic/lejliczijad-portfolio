import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import workflow from '../../../.github/workflows/deploy.yml?raw';
import astroConfig from '../../../astro.config.ts?raw';

// Read from disk: Vite refuses to serve cloudflare.config.ts as a `?raw` module.
const workerConfig = readFileSync(
  new URL('../../../cloudflare.config.ts', import.meta.url),
  'utf8',
);

describe('production smoke test', () => {
  it('expects the same short SHA that /api/health reports', () => {
    const reported = /sha\.slice\(0, (\d+)\)/.exec(astroConfig)?.[1];
    const expected = /--arg sha "\$\{GITHUB_SHA::(\d+)\}"/.exec(workflow)?.[1];

    expect(reported).toBeDefined();
    expect(expected).toBe(reported);
  });

  // With workers.dev off, `cf deploy` prints no URL, so the check must know the address.
  it('checks the custom domain, the only production address (P1.QA.10)', () => {
    expect(workerConfig).toMatch(/^\s*workersDev: false,$/m);
    expect(workerConfig).toMatch(/^\s*previewUrls: true,$/m);
    expect(workflow).toContain('PUBLIC_SITE_URL: https://lejliczijad.com');
    expect(workflow).toContain('BASE_URL: ${{ env.PUBLIC_SITE_URL }}');
  });
});
